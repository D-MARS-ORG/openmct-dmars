# Hosting

The project has three uses, and each needs a different kind of hosting. Only the demo exists today. The other two sections are recommendations for the classroom and mission versions.

| Use              | Where                                        | Why                                                       |
| ---------------- | -------------------------------------------- | --------------------------------------------------------- |
| Demo             | GitHub Pages                                 | Static files: free, fast, no server to maintain           |
| Classroom        | Docker Compose on one laptop                 | One command, and no internet needed                       |
| Mission: habitat | Docker Compose on a small server at the site | Must keep working when the link to Earth is down          |
| Mission: Earth   | A managed container service in the cloud     | Must be reachable by many people, with logins and backups |

## Demo: GitHub Pages

1. In the repository settings, under Pages, choose **GitHub Actions** as the source. This is needed once.
2. Under Actions, run the **Publish demo** workflow. It builds, tests and publishes the site.

Publishing is started by hand, so nothing goes public by accident. To publish every change to `main`, add a `push` trigger to `.github/workflows/pages.yml`.

The build uses relative paths, so `dist/` also works on any other static host.

## Classroom: one laptop

- One container image, published to GitHub Container Registry for Intel and ARM.
- `docker compose up` starts the server, the simulator and the database.
- Students open the laptop's address over the local network. Nothing loads from the internet.

## Mission: two sites

```mermaid
flowchart LR
  subgraph Habitat
    N[Sensor nodes] -->|MQTT| B[Broker] --> A[Server] --> DB[(Database)]
    A --> HR[Habitat room]
  end
  subgraph Earth
    G[Server<br/>holds data 10 minutes] --> DB2[(Database)]
    G --> ER[Mission Support room]
  end
  A -->|encrypted, outgoing only,<br/>resumes after a break| G
```

- **The server applies the delay, not the browser.** Earth's API must never return a sample that is too young.
- **The habitat sends; Earth never connects in.** The habitat then needs no open ports.
- **The habitat stores first and sends second.** When the link returns, it continues from the last sample Earth confirmed.
- **PostgreSQL for storage** at both sites, with nightly backups and a tested restore. The cost is fixed.
- **Kubernetes only for Earth, and only once several missions run at the same time.** For one mission it adds work without a benefit. The same images run on it unchanged.

## Compared with the 2021 deployment

| 2021                                                              | Now or recommended                                               |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| Built on a laptop and copied over SSH                             | Built and tested by GitHub Actions                               |
| Files deleted on the server, then replaced: downtime, no way back | Versioned releases; rolling back means choosing the previous one |
| Two folders with two copies of the sensor list                    | One build; each room is a setting                                |
| Dependencies installed on the server                              | Everything is inside the image                                   |
| Server address and user name in the repository                    | Stored as deployment settings                                    |
| Plain HTTP on port 80                                             | HTTPS everywhere                                                 |
| History kept in memory and lost on restart                        | Database with backups                                            |

## Before any server goes live

- HTTPS and logins, for example with an existing identity provider
- Secrets kept outside the repository and the images
- Containers that run as a normal user, with health checks
- An alert when a sensor goes silent, and when the link is down
- A restore from backup that someone has actually tried
