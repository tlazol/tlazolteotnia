---
title: "A Note to Self for When Every macOS Update Kills Docker on Colima"
published: false
description: "Every time I update macOS, Colima (my Docker daemon) goes down, so I wrote down the commands to check its status, try starting it, force-stop it, and start it again. I really wish it would stop dying every single time."
tags: docker, macos, colima, devops
canonical_url: https://0rga.org/en/blog/how-to-reset-colima
cover_image: https://0rga.org/images/og/en/how-to-reset-colima.png
---

## What is Colima?

Colima is a CLI tool for running container runtimes like Docker on macOS.

macOS can't run the Linux Docker daemon directly.

So under the hood, Colima uses Lima to start a lightweight Linux virtual machine and runs the Docker daemon inside that VM.

## How to restart Colima

### Check Colima's status

```console
% colima status
FATA[0000] colima is not running
```

### Try starting Colima

```console
% colima start
INFO[0001] starting colima
INFO[0001] runtime: docker
INFO[0006] starting ...                                  context=vm
> Using the existing instance "colima"
> errors inspecting instance: [vz driver is running but host agent is not]
FATA[0006] error starting vm: error at 'starting': exit status 1
```

### Force-stop Colima

```console
% colima stop -f
INFO[0000] stopping colima
INFO[0000] stopping ...                                  context=vm
INFO[0001] done
```

### Start Colima

```console
% colima start
INFO[0001] starting colima
INFO[0001] runtime: docker
INFO[0003] starting ...                                  context=vm
INFO[0022] provisioning ...                              context=docker
INFO[0023] starting ...                                  context=docker
INFO[0025] done
```

That's it.

I'm sure it'll be down again after the next OS update, so I plan to come back to this note when it is.

---

**Related posts**

- [Moving my personal site from React Router to TanStack Start](https://0rga.org/en/blog/react-router-to-tanstack-start)
- [Designing a data platform with an AI agent, starting from the data model](https://0rga.org/en/blog/designing-a-data-platform-with-codex)
