# API hosting on AWS

Production hosting for the two Tatweer Hackathon (Edition 2) backends. It lives in the LiwaFlow repository and also deploys the Liwa Roots API from a sibling checkout. Run every command below from this directory (`deployment/aws/`).

Live now: `https://flow-api.13-61-38-98.sslip.io` and `https://roots-api.13-61-38-98.sslip.io` (each serves `/health` and `/docs`).

| Service | Track | Source | Frontend (GitHub Pages) |
| --- | --- | --- | --- |
| `liwaroots-api` | Track 2 · Community | [`m4hdhi/liwaroots`](https://github.com/m4hdhi/liwaroots) `server/` | https://tatweer.pagik.eu |
| `liwaflow-api` | Track 1 · Environment | [`m4hdhi/liwaflow`](https://github.com/m4hdhi/liwaflow) `server/` | https://liwa-system.pagik.eu |

```mermaid
flowchart LR
    R["Liwa Roots site<br/>tatweer.pagik.eu"] -->|HTTPS + SSE| C
    F["LiwaFlow site + portal<br/>liwa-system.pagik.eu"] -->|HTTPS + SSE| C
    D["ESP32 / ThingsBoard<br/>telemetry"] -->|POST /api/ingest| C
    subgraph EC2["AWS EC2 · Ubuntu 24.04 · Docker Compose"]
      C["Caddy<br/>auto-HTTPS"] --> RA["liwaroots-api<br/>Hono + SQLite"]
      C --> FA["liwaflow-api<br/>Hono + SQLite"]
      RA --- RV[("roots-data")]
      FA --- FV[("flow-data")]
    end
    FA -.->|optional| AI["Anthropic API<br/>Copilot"]
```

One small EC2 instance runs both APIs. Caddy terminates TLS with automatic certificates, streams Server-Sent Events unbuffered and adds security headers. Each API keeps its SQLite database in a Docker volume on an encrypted EBS disk, with a daily online backup kept for 14 days. The containers run read-only as a non-root user.

## Deploy from scratch (about 10 minutes)

Prerequisites on your Mac: the AWS CLI signed in to your account, plus `rsync` and `ssh` (both preinstalled). Clone [`m4hdhi/liwaroots`](https://github.com/m4hdhi/liwaroots) next to this repository (`../liwaroots`), or set `LIWAROOTS_DIR` to its path.

```bash
brew install awscli
```

```bash
aws login
```

`aws login` signs in through the browser with your console account. Alternatively, use `aws configure` with an IAM access key.

1. **Create the host.** Imports your existing `~/.ssh/id_ed25519.pub`, opens SSH to your current IP only, and HTTP/HTTPS to everyone.

   ```bash
   ./aws/bootstrap.sh
   ```

   The default region is `eu-north-1` (Stockholm), the home region of the team's AWS account. Set `AWS_REGION` to use another region; the UAE region `me-central-1` is opt-in and must be enabled first.

2. **Point DNS at the Elastic IP** the script prints: `roots-api.pagik.eu` and `flow-api.pagik.eu` as A records. Without DNS access, use the `*.sslip.io` names the script prints instead.

3. **Configure secrets.**

   ```bash
   cp .env.example .env
   ```

   Fill in the two hostnames, the allowed site origins, a `FARMER_INVITE_CODE` and a `MANAGER_INVITE_CODE` (`openssl rand -hex 6` each), and optionally `ANTHROPIC_API_KEY` for the AI Copilot. `.env` and `.deploy-state` are git-ignored; never commit them.

4. **Deploy.** Uploads this repository's `server/` and the Liwa Roots `server/`, builds the images on the host, starts the stack and runs the smoke test. `./deploy.sh flow` or `./deploy.sh roots` rebuilds one API only.

   ```bash
   ./deploy.sh
   ```

5. **Point the frontends at the APIs.** Production builds already fall back to the `*.sslip.io` hosts above. For other hostnames, set the GitHub repository variables, then re-run each Pages workflow:

   ```bash
   gh variable set VITE_API_URL --repo m4hdhi/liwaroots --body "https://roots-api.pagik.eu"
   ```

   ```bash
   gh variable set NEXT_PUBLIC_API_URL --repo m4hdhi/liwaflow --body "https://flow-api.pagik.eu"
   ```

## Day-to-day

| Task | Command |
| --- | --- |
| Redeploy one API | `./deploy.sh roots` or `./deploy.sh flow` |
| Health and CORS check | `scripts/smoke-test.sh flow https://flow-api.13-61-38-98.sslip.io` (or `roots` and its URL) |
| Logs | `ssh ubuntu@HOST 'cd /opt/liwa && docker compose logs -f --tail 100'` |
| Manual backup | `ssh ubuntu@HOST 'sudo /opt/liwa/scripts/backup.sh'` |
| Download backups | `scp -r ubuntu@HOST:/opt/liwa/backups ./backups` |
| Remove everything | `./aws/teardown.sh` (asks for confirmation) |

## Cost

A `t3.small` with a 30 GB gp3 disk and an Elastic IP costs roughly USD 20–25 per month, depending on region. Run `aws/teardown.sh` after the hackathon to stop all charges. Download the backups first.

## Security notes

- Secrets live only in `.env` on your machine and `/opt/liwa/.env` (mode 600) on the host. `.env` is git-ignored.
- SSH is restricted to the IP that ran `bootstrap.sh`. If your IP changes, update the `deployer-ssh` rule in the security group.
- IMDSv2 is required, the disk is encrypted, and Ubuntu unattended upgrades are enabled.
- The Anthropic key never reaches a browser. Only `liwaflow-api` calls the API.
- Live-update streams pass the session token as `?token=`. Caddy writes no access log and strips `token` from its error log; the APIs log method, path, status and duration only.
