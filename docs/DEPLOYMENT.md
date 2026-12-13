# LiwaFlow deployment

LiwaFlow is a product in the Liwa Systems ecosystem. The proposed ecosystem domains are `liwa-system.pagik.eu`, `liwaroots.pagik.eu` and `liwaflow.pagik.eu`. The active Pages origin is `liwa-system.pagik.eu`. Phase 1.1 uses it as the canonical origin while the proposed `liwaflow.pagik.ae` is unavailable. The `.eu` product-domain DNS example below describes the earlier requested domain setup.

| Responsibility | Repository and branch |
|---|---|
| Application development and review | `m4hdhi/liwaflow`, `main` |
| Static build and GitHub Pages publication | `icymust/liwaflow`, `main` |

## Local development and static export

Use Node.js 22.18 or later and npm. CI uses the latest patch release of Node 22.

```sh
npm ci
npm run dev
```

For a production copy:

```sh
npm run lint
npm run typecheck
npm test
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory out
```

Open `http://127.0.0.1:4173/`. The production export has `out/index.html`, `out/sitemap.xml`, local WebP images and scripts under `out/_next/`. The production base path is empty, so test at the root of a host.

## First deployment

1. Commit and push the reviewed application, including `package-lock.json` and the static export config, to `m4hdhi/liwaflow:main`.
2. In `icymust/liwaflow:main`, install the workflow at `.github/workflows/deploy.yml` if it is absent. The [source copy](../deployment/github-pages/.github/workflows/deploy.yml) is the only file required from the template directory. The publication repository is private and requires a GitHub plan that supports Pages from private repositories. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. In the publication repository, open **Settings → Pages → Build and deployment** and select **GitHub Actions**. Allow the official Actions used by the workflow if your policy restricts them. If you create or configure the `github-pages` environment manually, allow deployments from `main`. Required reviewers will pause scheduled deployments for approval.
4. Configure the custom domain and DNS as described below.
5. In **Actions → Deploy LiwaFlow to GitHub Pages**, select **Run workflow** on `main`. Check the source SHA in the run summary, confirm both jobs succeed and open the production URL. Verify the homepage, asset loading, sitemap and `/deployment-revision.json`.

## Custom domain and HTTPS

Prefer verifying `liwaflow.pagik.eu` (or its parent domain) for the `icymust` GitHub account using the TXT challenge displayed in account **Settings → Pages**. Keep that TXT record in DNS. Then enter `liwaflow.pagik.eu` under the publication repository’s **Settings → Pages → Custom domain** and save it. Pages settings control the domain for an Actions workflow. [Domain ownership verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages), [Custom domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

| Type | Name in the `pagik.eu` zone | Target |
|---|---|---|
| CNAME | `liwaflow` | `icymust.github.io` |

Check `dig +short CNAME liwaflow.pagik.eu`. It should return `icymust.github.io.`. Once the DNS check passes and GitHub provisions the certificate, enable **Enforce HTTPS** in Pages settings and recheck the live URL.

## Scheduled runs and deployment history

GitHub schedules checks at minutes 7, 22, 37 and 52 of every UTC hour. Runs can be delayed. A change to the deployment workflow on publication `main` also starts a check. Workflow runs share a concurrency group and an active run is allowed to finish.

The build job fetches source `main` anonymously. It compares the selected source SHA and workflow file hash with the public site's `deployment-revision.json`. An exact match skips the build and deploy. If the receipt is unavailable or invalid, the workflow builds and validates the selected source again. Failed builds leave the previous site live. Only the artifact deploy job receives Pages write and OIDC permissions.

### Optional immediate trigger

The workflow accepts `repository_dispatch` with event type `liwaflow-source-updated`. To enable an immediate build after a successful source pipeline on `main`, configure that pipeline to POST to `/repos/icymust/liwaflow/dispatches` with the event type. Use a GitHub App installation token for the publication repository with **Contents: write** permission, or an existing approved fine-grained credential with that same repository scope. Store credentials in the source repository’s Actions secrets and pass no source ref in the payload. The dispatch is only a wake-up signal. The default source-repository `GITHUB_TOKEN` cannot dispatch to the separate repository. [Repository dispatch API](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event)

## Rollback

1. Choose the full SHA of a previously reviewed, working static-export commit from a successful run. It must be reachable from source `main`.
2. In the publication repository, set the Actions repository variable `LIWAFLOW_SOURCE_SHA` to that SHA under **Settings → Secrets and variables → Actions → Variables**.
3. Run the workflow manually and verify the live revision receipt. Subsequent scheduled and manual runs respect the pin.
4. To resume following source `main`, delete the variable and run the workflow again.

## Troubleshooting

| Symptom | Check |
|---|---|
| Source ref or lockfile missing | Confirm the approved changes were pushed to public source `main`. Check any rollback pin. |
| Workflow missing or skipped | Confirm the workflow exists at the root workflow path on publication `main` and Actions is enabled. |
| Pages settings unavailable or deployment fails | Check plan eligibility for the private repository, Pages publishing source, allowed Actions and environment branch restrictions. |
| DNS or HTTPS pending | Check CNAME and verification TXT records, remove conflicting records for the same host and allow time for propagation and certificate provisioning. |
| Page opens but assets fail | Confirm the custom domain serves the site at its root and inspect `/_next/` and `/images/` requests in the browser. The default project subpath is outside this production configuration. |
| Unexpected revision or repeated deployment | Check the rollback variable, the run summary and whether the HTTPS revision receipt is reachable. An unavailable receipt falls back to a build. |

## Future ThingsBoard integration

Use a separate HTTPS backend for telemetry ingestion, ThingsBoard credentials and farm-level access control. The static frontend can call an authenticated API with an explicit CORS policy for the production origin. Keep device and ThingsBoard tokens in the backend’s secret store. Phase 1 uses local demo data.
