Locked package versions for Reel's Python add-ons, written by `tools/Lock AI packages.command` from a working
install. When a file here exists, Reel's installer passes it to pip as constraints (`-c`): every Mac gets exactly
these versions. With no file, the add-on installs as before (its own package pinned, the rest the newest that fit).

When an add-on's own pinned commit changes (kitten.js COMMIT, verbatim.js RELEASE, ghost.js RELEASE), install it once
and run the tool again, so the locks match it.
