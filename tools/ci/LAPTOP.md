# Run the checks on your own laptop (HP Omen, Windows + WSL)

A private GitHub runner on your laptop, inside WSL (Ubuntu), so it never sees your Windows files.
Checks sent with `node tools/ci/submit.js --laptop ...` run there; all others still run on GitHub's machines.

## Once (about 15 minutes)
1. **WSL:** Windows PowerShell as admin: `wsl --install -d Ubuntu-24.04`, restart, open Ubuntu, create a user.
2. **Tools** (in Ubuntu): `sudo apt update && sudo apt install -y git curl unzip openjdk-21-jre-headless`
   then let the runner install browser libraries: `echo "$USER ALL=(ALL) NOPASSWD: /usr/bin/apt-get, /usr/bin/apt" | sudo tee /etc/sudoers.d/hub-runner`
3. **Runner:** GitHub → `ironlog` → Settings → Actions → Runners → **New self-hosted runner** → Linux / x64.
   Run its download and `./config.sh ...` lines inside Ubuntu. When it asks for labels, type `hub-laptop`.
4. **Keep strangers out:** Settings → Actions → General → "Fork pull request workflows from outside collaborators" →
   **Require approval for all outside collaborators**.
5. **Start:** `./run.sh` (or `sudo ./svc.sh install && sudo ./svc.sh start` to start with Windows/WSL).

## Use
`node tools/ci/submit.js --laptop --name x --cmd "..."` (results come back the same way). If the laptop is off, the
job waits in GitHub's queue until it is on: use plain submits (GitHub's machines) for anything urgent.

## Switch off
Settings → Actions → Runners → the runner → Remove. Or stop `./run.sh`.

## Safety
- The job that runs our commands has read-only repo access and no saved credentials (review 2026-12-18 H1).
- Only pushes to `ci/laptop-*` by this repo's own account run there; pull requests never do.
- Keep nothing private inside the WSL user; it is a test machine.
