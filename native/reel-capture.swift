// reel-capture (1.12): the screen recorded by macOS itself (ScreenCaptureKit), written by the Mac's encoder
// (AVAssetWriter, on the media engine) straight to the recording's MP4. Replaces the browser's screen recorder when
// Settings › Recording › "Record the screen with macOS's own recorder" is on: a sharper picture at the frame rate
// asked for, H.264 or HEVC, and the Mac's sound captured with it. Reel's other recorders (microphone, camera,
// the apps' sound, the pointer) carry on as before, beside it.
//
//   reel-capture --source screen:<display id>:0 | window:<window id>:0 --out <file.mp4> --fps <n>
//                --max <w>x<h> --codec h264|hevc --bitrate <bits/s> --cursor 0|1 --audio 0|1 --rate <Hz>
//
// stdout: the Mac's sound, if --audio 1, as 32-bit float stereo samples (interleaved, little-endian), nothing else;
//         Reel writes them into the recording's WAV, as it did the browser's.
// stderr: one JSON object a line: {"ready":{"w":…,"h":…}} once capturing, {"started":true} at the first frame
//         written, {"ended":"why"} when macOS stopped the capture itself (the window closed, the display went away),
//         {"done":{"frames":n,"seconds":s}} when the file is finished, {"error":"why"} (and exit 2) on a failure.
// stdin:  "pause", "resume", "stop" (one a line). The end of stdin (Reel gone) or SIGTERM stops and finishes too.
//
// The file is written in 4-second fragments, so even a take cut short (power lost, the helper killed) is readable
// up to its last fragment; Reel rewrites it as a plain MP4 afterwards, as it does the browser's recordings.
import AVFoundation
import CoreMedia
import Foundation
import ScreenCaptureKit
import VideoToolbox

setvbuf(stderr, nil, _IONBF, 0)
signal(SIGPIPE, SIG_IGN)

func say(_ obj: [String: Any]) {
    if let d = try? JSONSerialization.data(withJSONObject: obj), let s = String(data: d, encoding: .utf8) {
        FileHandle.standardError.write((s + "\n").data(using: .utf8)!)
    }
}
func die(_ msg: String) -> Never { say(["error": msg]); exit(2) }

// ---- arguments
var opt: [String: String] = [:]
do {
    let a = Array(CommandLine.arguments.dropFirst())
    var i = 0
    while i + 1 < a.count { if a[i].hasPrefix("--") { opt[String(a[i].dropFirst(2))] = a[i + 1] }; i += 2 }
}
guard let source = opt["source"], let out = opt["out"], out.hasPrefix("/") else {
    die("usage: reel-capture --source screen:<id>:0|window:<id>:0 --out /file.mp4 [--fps 30] [--max 3840x2160] [--codec h264|hevc] [--bitrate n] [--cursor 1] [--audio 0] [--rate 48000]")
}
let parts = source.split(separator: ":")
guard parts.count >= 2, let srcId = UInt32(parts[1]), parts[0] == "screen" || parts[0] == "window" else { die("Bad source \(source)") }
let isWindow = parts[0] == "window"
let fps = max(1, min(120, Int(opt["fps"] ?? "30") ?? 30))
let maxWH: (Int, Int) = {
    let m = (opt["max"] ?? "3840x2160").split(separator: "x").compactMap { Int($0) }
    return m.count == 2 && m[0] >= 320 && m[1] >= 200 ? (m[0], m[1]) : (3840, 2160)
}()
let hevc = (opt["codec"] ?? "h264") == "hevc"
let cursor = (opt["cursor"] ?? "1") != "0"
let wantAudio = (opt["audio"] ?? "0") == "1"
let rate: Int = { let r = Int(opt["rate"] ?? "") ?? 48000; return [44100, 48000, 96000].contains(r) ? r : 48000 }()
if FileManager.default.fileExists(atPath: out) { die("The recording file already exists") }

// ---- the recorder
final class Recorder: NSObject, SCStreamOutput, SCStreamDelegate {
    let writer: AVAssetWriter
    let input: AVAssetWriterInput
    var stream: SCStream?
    let lock = NSLock()
    // all of these under `lock`: the picture and sound arrive on their own queues, the commands on the main one
    var started = false, finishing = false, paused = false
    var pauseAt = CMTime.invalid, shift = CMTime.zero // pauses left out of the file's time
    var lastPts = CMTime.invalid, frames = 0, firstPts = CMTime.invalid
    var dropped = 0
    let out = FileHandle.standardOutput

    init(url: URL, w: Int, h: Int, bitrate: Int) throws {
        let wr = try AVAssetWriter(outputURL: url, fileType: .mp4)
        wr.movieFragmentInterval = CMTime(seconds: 4, preferredTimescale: 600)
        writer = wr
        var comp: [String: Any] = [
            AVVideoAverageBitRateKey: bitrate,
            AVVideoExpectedSourceFrameRateKey: fps,
            AVVideoMaxKeyFrameIntervalKey: fps * 2,
            AVVideoAllowFrameReorderingKey: false, // no B-frames: the frames go out in the order they came
        ]
        comp[AVVideoProfileLevelKey] = hevc ? (kVTProfileLevel_HEVC_Main_AutoLevel as String) : AVVideoProfileLevelH264HighAutoLevel
        let inp = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: hevc ? AVVideoCodecType.hevc : AVVideoCodecType.h264,
            AVVideoWidthKey: w, AVVideoHeightKey: h,
            AVVideoCompressionPropertiesKey: comp,
            AVVideoColorPropertiesKey: [
                AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
            ],
        ])
        inp.expectsMediaDataInRealTime = true
        input = inp
        super.init()
        guard writer.canAdd(input) else { throw NSError(domain: "reel", code: 1, userInfo: [NSLocalizedDescriptionKey: "The Mac's encoder won't take this picture size (\(w)×\(h))"]) }
        writer.add(input)
        guard writer.startWriting() else { throw writer.error ?? NSError(domain: "reel", code: 2, userInfo: [NSLocalizedDescriptionKey: "The recording file couldn't be started"]) }
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sb: CMSampleBuffer, of type: SCStreamOutputType) {
        guard sb.isValid else { return }
        if #available(macOS 13.0, *), type == .audio { sound(sb); return } // (the Mac's sound comes from macOS 13 on)
        guard type == .screen else { return }
        // only frames with a new picture (macOS also sends "nothing changed" and "blank" ones)
        guard let att = CMSampleBufferGetSampleAttachmentsArray(sb, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let raw = att.first?[.status] as? Int, let st = SCFrameStatus(rawValue: raw), st == .complete,
              CMSampleBufferGetImageBuffer(sb) != nil else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sb)
        lock.lock(); defer { lock.unlock() }
        if finishing || paused { return }
        if !started {
            writer.startSession(atSourceTime: pts)
            started = true; firstPts = pts
            say(["started": true])
        }
        let t = CMTimeSubtract(pts, shift)
        if lastPts.isValid && CMTimeCompare(t, lastPts) <= 0 { return } // never out of order
        guard input.isReadyForMoreMediaData else { dropped += 1; return } // the encoder's busy: skip one rather than queue up
        var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: t, decodeTimeStamp: .invalid)
        var moved: CMSampleBuffer?
        guard CMSampleBufferCreateCopyWithNewTiming(allocator: nil, sampleBuffer: sb, sampleTimingEntryCount: 1, sampleTimingArray: &timing, sampleBufferOut: &moved) == noErr,
              let m = moved, input.append(m) else { dropped += 1; return }
        lastPts = t; frames += 1
    }

    /// The Mac's sound, as interleaved float stereo on stdout (left out while paused, as the picture is).
    func sound(_ sb: CMSampleBuffer) {
        lock.lock(); let skip = finishing || paused || !started; lock.unlock()
        if skip { return }
        guard let fd = CMSampleBufferGetFormatDescription(sb), let asbdP = CMAudioFormatDescriptionGetStreamBasicDescription(fd) else { return }
        let asbd = asbdP.pointee
        guard asbd.mFormatID == kAudioFormatLinearPCM, asbd.mFormatFlags & kAudioFormatFlagIsFloat != 0, asbd.mBitsPerChannel == 32 else { return }
        let n = CMSampleBufferGetNumSamples(sb)
        if n <= 0 { return }
        var data = Data(count: n * 2 * 4)
        try? sb.withAudioBufferList { abl, _ in
            let bufs = Array(abl)
            data.withUnsafeMutableBytes { (raw: UnsafeMutableRawBufferPointer) in
                let o = raw.bindMemory(to: Float32.self)
                if asbd.mFormatFlags & kAudioFormatFlagIsNonInterleaved != 0 {
                    // one buffer a channel: L and R (a mono source goes to both)
                    guard let l = bufs.first?.mData?.assumingMemoryBound(to: Float32.self) else { return }
                    let r = (bufs.count > 1 ? bufs[1].mData?.assumingMemoryBound(to: Float32.self) : nil) ?? l
                    for i in 0..<n { o[2 * i] = l[i]; o[2 * i + 1] = r[i] }
                } else {
                    guard let p = bufs.first?.mData?.assumingMemoryBound(to: Float32.self) else { return }
                    let ch = Int(max(1, asbd.mChannelsPerFrame))
                    for i in 0..<n { o[2 * i] = p[i * ch]; o[2 * i + 1] = p[i * ch + (ch > 1 ? 1 : 0)] }
                }
            }
        }
        try? out.write(contentsOf: data) // Reel gone: the sound just stops
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        say(["ended": error.localizedDescription])
        finish(code: 0)
    }

    func pause(_ on: Bool) {
        lock.lock(); defer { lock.unlock() }
        if on == paused || finishing { return }
        let now = CMClockGetTime(CMClockGetHostTimeClock())
        if on { pauseAt = now } else if pauseAt.isValid { shift = CMTimeAdd(shift, CMTimeSubtract(now, pauseAt)); pauseAt = .invalid }
        paused = on
    }

    /// Stops the capture and finishes the file (once, whoever asks first), then exits.
    func finish(code: Int32) {
        lock.lock()
        if finishing { lock.unlock(); return }
        finishing = true
        let s = stream; let wasStarted = started; let end = lastPts
        lock.unlock()
        Task { [self] in
            if let s { try? await s.stopCapture() }
            if !wasStarted {
                writer.cancelWriting()
                try? FileManager.default.removeItem(at: writer.outputURL)
                say(["error": "No picture came from the screen capture. Check System Settings › Privacy & Security › Screen & System Audio Recording for ProtoArt Reel."])
                exit(2)
            }
            input.markAsFinished()
            if end.isValid { writer.endSession(atSourceTime: CMTimeAdd(end, CMTime(value: 1, timescale: CMTimeScale(fps)))) }
            await writer.finishWriting()
            if writer.status != .completed { say(["error": "The recording file couldn't be finished: \(writer.error?.localizedDescription ?? "unknown")"]); exit(2) }
            lock.lock(); let n = frames; let d = dropped; let secs = end.isValid ? CMTimeSubtract(end, firstPts).seconds : 0; lock.unlock()
            say(["done": ["frames": n, "dropped": d, "seconds": secs]])
            exit(code)
        }
    }
}

var recorder: Recorder?

/// A display's pixels per point (2 on a Retina screen), for macOS before 14.
func displayScale(_ id: CGDirectDisplayID?) -> CGFloat {
    guard let id, let m = CGDisplayCopyDisplayMode(id), m.width > 0 else { return 2 }
    return CGFloat(m.pixelWidth) / CGFloat(m.width)
}

Task {
    do {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: !isWindow)
        let filter: SCContentFilter
        var rect = CGRect.zero, scale: CGFloat = 1
        if isWindow {
            guard let w = content.windows.first(where: { $0.windowID == srcId }) else { die("That window isn't open any more") }
            filter = SCContentFilter(desktopIndependentWindow: w)
            let mid = CGPoint(x: w.frame.midX, y: w.frame.midY)
            rect = w.frame; scale = displayScale((content.displays.first { $0.frame.contains(mid) } ?? content.displays.first)?.displayID)
        } else {
            guard let d = content.displays.first(where: { $0.displayID == srcId }) else { die("That display isn't connected any more") }
            filter = SCContentFilter(display: d, excludingWindows: [])
            rect = d.frame; scale = displayScale(d.displayID)
        }
        // (macOS 14 and on say it exactly)
        if #available(macOS 14.0, *) { rect = filter.contentRect; scale = CGFloat(filter.pointPixelScale) }
        // its size in pixels (a Retina screen records sharp), made smaller to fit the most asked for, in even numbers
        var w = Double(rect.width * scale), h = Double(rect.height * scale)
        let k = min(1, Double(maxWH.0) / w, Double(maxWH.1) / h)
        w = (w * k / 2).rounded() * 2; h = (h * k / 2).rounded() * 2
        guard w >= 16, h >= 16 else { die("The picture to record is too small") }
        let cfg = SCStreamConfiguration()
        cfg.width = Int(w); cfg.height = Int(h)
        cfg.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(fps))
        cfg.showsCursor = cursor
        cfg.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
        cfg.colorMatrix = CGDisplayStream.yCbCrMatrix_ITU_R_709_2
        cfg.queueDepth = 6
        // the Mac's sound: macOS 13 and on (on macOS 12 the recording has the picture, and Reel records the microphone itself)
        var audioOn = false
        if #available(macOS 13.0, *) {
            audioOn = wantAudio
            cfg.capturesAudio = wantAudio
            cfg.sampleRate = rate
            cfg.channelCount = 2
            cfg.excludesCurrentProcessAudio = true
        }
        let bitrate = Int(opt["bitrate"] ?? "") ?? Int(min(45e6, max(6e6, w * h * Double(fps) * (hevc ? 0.09 : 0.14))))
        let r = try Recorder(url: URL(fileURLWithPath: out), w: Int(w), h: Int(h), bitrate: bitrate)
        let s = SCStream(filter: filter, configuration: cfg, delegate: r)
        r.stream = s
        recorder = r
        try s.addStreamOutput(r, type: .screen, sampleHandlerQueue: DispatchQueue(label: "reel.capture.screen", qos: .userInteractive))
        if audioOn, #available(macOS 13.0, *) { try s.addStreamOutput(r, type: .audio, sampleHandlerQueue: DispatchQueue(label: "reel.capture.audio", qos: .userInteractive)) }
        try await s.startCapture()
        say(["ready": ["w": Int(w), "h": Int(h), "fps": fps, "codec": hevc ? "hevc" : "h264", "audio": audioOn]])
        // a still screen sends no new frames: the first one is asked for by the capture itself within a moment;
        // nothing at all after 8 seconds means macOS isn't letting Reel see the screen
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) {
            if let r = recorder { r.lock.lock(); let ok = r.started; r.lock.unlock(); if !ok { r.finish(code: 2) } }
        }
    } catch {
        let ns = error as NSError
        if ns.domain == SCStreamErrorDomain && ns.code == SCStreamError.Code.userDeclined.rawValue {
            die("macOS didn't allow the screen recording. Turn on ProtoArt Reel in System Settings › Privacy & Security › Screen & System Audio Recording.")
        }
        die(error.localizedDescription)
    }
}

// ---- commands
func stopNow() { if let r = recorder { r.finish(code: 0) } else { exit(0) } }
let term = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
signal(SIGTERM, SIG_IGN)
term.setEventHandler { stopNow() }
term.resume()
Thread.detachNewThread {
    while let line = readLine(strippingNewline: true) {
        switch line.trimmingCharacters(in: .whitespaces) {
        case "pause": recorder?.pause(true)
        case "resume": recorder?.pause(false)
        case "stop": DispatchQueue.main.async { stopNow() }; return
        default: break
        }
    }
    DispatchQueue.main.async { stopNow() } // Reel went away: finish what's recorded
}
dispatchMain()
