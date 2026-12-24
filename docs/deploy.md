# Production deploy

GitHub Actions builds the images and Dokploy only pulls them. The VPS runs about 60 containers on 6 CPUs and 12.5 GB of memory, so a `next build` there can take the other services down.

| Service | Dockerfile | Image |
| --- | --- | --- |
| api | `Dockerfile.api` | `ghcr.io/jcsoftdev/pulzifi-api` |
| worker | `Dockerfile.worker` | `ghcr.io/jcsoftdev/pulzifi-worker` |
| scraper | `modules/infra/scraper/Dockerfile` | `ghcr.io/jcsoftdev/pulzifi-scraper` |
| frontend | `frontend/Dockerfile` | `ghcr.io/jcsoftdev/pulzifi-frontend` |

## What happens on a push to main

1. `.github/workflows/deploy.yml` runs the tests and lists the services whose files changed. A manual run selects all four.
2. `.github/workflows/images.yml` builds those images and pushes them with the tags `main` and `sha-<full commit sha>`.
3. If the repository variable `DOKPLOY_PULLS_IMAGES` is `true`, the workflow asks Dokploy to deploy each service.

Pull requests that touch a Dockerfile or these workflows build the images without pushing them.

The layer cache lives next to each image, under the `buildcache` tag. Only `main` writes it, and only the layers that changed are uploaded. Pull requests just read it.

## First switch from building on the VPS

1. In Dokploy, turn off Auto Deploy on every Pulzifi application **before** merging. With it on, Dokploy builds on the VPS on every push.
2. Run the workflow once to publish the four images. Leave `DOKPLOY_PULLS_IMAGES` unset, so nothing is deployed.
3. If the packages are private, add `ghcr.io` in Dokploy, Settings, Registry, with a token that only has `read:packages`.
4. Change each application's source to Docker, with its image and the `main` tag.
5. Set `DOKPLOY_PULLS_IMAGES` to `true` and run the workflow again.

## Rollback

Set the application's image tag to `sha-<full commit sha>` in Dokploy and deploy it. Set it back to `main` to follow new releases.

## Secrets

The images carry no secrets: `next build` uses placeholders, and the containers read real values from each application's Dokploy environment.
