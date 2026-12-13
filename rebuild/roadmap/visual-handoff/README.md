# Commander Companion visual handoff

[Integration instructions](../Commander-Companion-Claude-Integration-Handoff.md) and [the archive download index](../visual-rebuild-handoff.md) are in the roadmap.

`layout-reference/` contains the iPhone and iPad placement maps and palette configuration. `archive-manifest.json` lists the planned repository path, size and SHA-256 for each of the 13 archive parts. The binary archives are currently available through the download index.

## Where the archives are now (13 Dec 2026)

The 18 design handoff zips (298 MB) were removed from this folder going forward (owner approved idea "repozips", 13 Dec): GitHub
Pages published them and every clone downloaded them, and the app never loads them. They are in the project's shared files folder
(`/mnt/project-files/visual-handoff/`, with `SHA256SUMS.txt`), and the repository's history still holds them (no history rewrite):
`git show <commit before 13 Dec>:rebuild/roadmap/visual-handoff/<name>.zip > <name>.zip` restores one.
