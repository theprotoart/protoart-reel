# Third-party notices

Distributed builds of ProtoArt Reel bundle the following software. Their full license texts are
shipped inside the app at `ProtoArt Reel.app/Contents/Resources/Licenses/`.

| Component | License | Notes |
|---|---|---|
| Electron 44.11.6 | MIT | `Electron-LICENSE.txt` |
| Chromium (bundled in Electron), including its media codecs and libraries | BSD-3-Clause and various | `LICENSES.chromium.html` |
| Node.js (bundled in Electron) | MIT and various | Covered by `LICENSES.chromium.html` and the Electron license |
| RNNoise v0.1.1 (Xiph.Org, Mozilla; Jean-Marc Valin), including its trained weights | BSD-3-Clause | `RNNoise-COPYING.txt`; compiled into the `reel-voice` helper |

Build-time tools (`@electron/fuses` and its dependencies, MIT/ISC/Apache-2.0) aren't included in the
app.

## Not bundled, used when present

ProtoArt Reel does not include or download any AI model. When Protoart Studio is installed on the same
Mac, Reel uses the engines and models it already has:

| Component | License | Used for |
|---|---|---|
| ERNIE-Image Turbo (Baidu) via mflux (MLX) | Apache-2.0 / MIT | Thumbnail art and AI Image |
| ERNIE LoRA files in Protoart Studio's LoRA folder | Set by each LoRA's author | Optional styles you choose |
| FLUX.2 [klein] 4B (Black Forest Labs) via mflux (MLX) | Apache-2.0 (model) / MIT (mflux) | Second picture engine; the 4-bit MLX conversion Protoart Studio uses (ar9av/FLUX.2-klein-4B-mflux-4bit), never shipped with Reel |
| FLUX.2 klein LoRA files in Protoart Studio's “FLUX.2” LoRA folder | Set by each LoRA's author | Optional styles you choose |
| Audio Unit plug-ins installed on your Mac (e.g. CEDAR, Waves) | Their own licences | Hosted only when you add them; nothing of theirs is copied or bundled |
| Qwen2.5-0.5B/1.5B-Instruct (Alibaba) via Transformers | Apache-2.0 | Prompt suggestions |
| SAM-Audio (Meta), small / large, as converted for MLX by mlx-community | SAM License (Meta, 2025-11-19): https://github.com/facebookresearch/sam-audio/blob/main/LICENSE | 👻 Isolate a sound; downloaded by GET in that window (from Hugging Face), never shipped with Reel. Use is subject to the SAM License, including its restrictions on prohibited uses |
| mlx-audio (Prince Canuma and contributors), with MLX, transformers and the T5-base text encoder (Google) | MIT (mlx-audio) / Apache-2.0 (T5) / their own licences | Runs SAM-Audio on the Mac's graphics chip; installed into Reel's own folder (pinned release v0.6.5) |
| KittenTTS 2 (KittenML), with MLX, PyTorch and their dependencies | Apache-2.0 (KittenTTS) / their own licences | Kitten voices; installed by GET KITTEN VOICES into Reel's own folder (pinned commit), never shipped with Reel |
| S3Gen decoder from Chatterbox Turbo (Resemble AI), as used by KittenTTS 2 | MIT | Turns Kitten's speech tokens into sound; downloaded with the model |

The app uses fonts installed with macOS; no fonts are bundled. The app icon and all artwork are
original to this project. ProtoArt Reel was designed after studying how ScreenFlow is put together
(its file layout, features and settings); no ScreenFlow code, artwork or resources are included. The
per-app audio, master and voice tools were likewise designed from the public documentation and manuals
of Loopback, SoundSource, Waves Clarity Vx and the Abbey Road TG Mastering Chain; no code, neural
networks, impulse responses or other resources from those products are included.


## CrisperWhisper 2.0 (word-for-word speech, downloaded only when you press GET WORD-FOR-WORD SPEECH)
- Inference code: nyrahealth/CrisperWhisper (MIT License), installed into Reel's own Python environment from a pinned
  commit, with PyTorch and Hugging Face Transformers.
- Model weights: nyralabs/CrisperWhisper2.0_large / _turbo, © nyra health GmbH, under the Nyra Health
  Non-Commercial Research License: free for research and other non-commercial use; commercial use needs a licence
  from nyra health. Reel doesn't ship the weights: they are downloaded from Hugging Face to this Mac.

## Screen reading (downloaded only when you press GET SCREEN READING)
- Model: VisionPsy2-850M (qvac/VisionPsy2-850M-GGUF, Q4_K_M with its Q8 vision projector), by Tether's QVAC
  (Apache License 2.0). Fine-tuned from Qwen3.5-0.8B (Apache 2.0); its training data includes MMIF-23k (Apache 2.0),
  Nemotron-Image-Training-v3 and a FineVision subset (CC BY 4.0). Reel doesn't ship the weights: they are downloaded
  from Hugging Face to this Mac and checked against Hugging Face's published SHA-256.
- Runner: llama.cpp's llama-server (ggml-org/llama.cpp, MIT License), its own build for Macs downloaded from its
  GitHub release and checked against the SHA-256 GitHub publishes for it. It listens only on this Mac (127.0.0.1).
