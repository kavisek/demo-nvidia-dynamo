# Demo NVIDIA Dynamo

This repository runs a local Kubernetes cluster with
[kind](https://kind.sigs.k8s.io/) and deploys workloads to it with
[Argo CD](https://argo-cd.readthedocs.io/).

## Before you begin

Install Docker, `kind` v0.32.0, and `kubectl`, and then start Docker.

## Start the cluster

Run the following command from the repository root:

```bash
make start
```

The command creates the cluster, or resumes it if it's stopped, and installs
Argo CD. To open the Argo CD UI, go to <http://localhost:9001>. The username and
password are both `argo`.

**Caution:** Argo CD runs over HTTP with anonymous administrator access. Use this
configuration only for local development.

## Manage the cluster

| Command | Description |
|---|---|
| `make start` | Creates or resumes the cluster and installs Argo CD. |
| `make stop` | Stops the cluster and keeps its state. |
| `make delete` | Deletes the cluster and all of its data. |
| `make status` | Shows nodes, pods, and Argo CD applications. |
| `make deploy` | Syncs Argo CD with the latest local commit. |

## Send a request to Dynamo

Argo CD deploys the following applications:

| Application | Namespace | Description |
|---|---|---|
| `dynamo-platform` | `dynamo-system` | The Dynamo operator, with its bundled Grove and KAI Scheduler. |
| `dynamo-mocker` | `dynamo` | A Dynamo frontend and a simulated worker. |
| `gpu-operator` | `gpu-operator` | The NVIDIA GPU Operator. It stays idle because the cluster has no GPU. |
| `prometheus` | `monitoring` | Prometheus, Alertmanager, and Grafana. Collects metrics from Dynamo. |
| `cluster-events` | `monitoring` | Collects Kubernetes events and adds a cluster dashboard to Grafana. |
| `volcano` | `volcano-system` | Disabled. The Volcano batch scheduler. |
| `lws` | `lws-system` | Disabled. LeaderWorkerSet, an alternative to Grove that uses Volcano. |

Argo CD lists the disabled applications as `OutOfSync` and `Missing`, but doesn't
install them. To install one, set `automated.enabled` to `true` in its manifest in
`argo/apps/`, commit the change, and run `make deploy`. Enable `volcano` before
`lws`.

The worker uses the Dynamo mocker, which doesn't need a GPU. It exercises the
Dynamo request path but returns mock text instead of real model output.

1. Check that the deployment is ready:

   ```bash
   kubectl --context kind-demo-nvidia-dynamo get dgd,pods -n dynamo
   ```

1. Send a chat completion request:

   ```bash
   curl http://localhost:9002/v1/chat/completions \
     -H 'Content-Type: application/json' \
     -d '{
       "model": "Qwen/Qwen3-0.6B",
       "messages": [{"role": "user", "content": "Hello!"}],
       "max_tokens": 32
     }'
   ```

**Note:** The first start downloads container images from NVIDIA and the model's
tokenizer from Hugging Face, so it needs internet access.

## Use the web frontend

The application in `frontend/` links to every application that the cluster exposes,
and has a chat for testing Dynamo:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:9000>. For more information, see the
[frontend README](frontend/README.md).

## View metrics and events

1. Open Grafana at <http://localhost:9009>. The username and password are both
   `admin`.
1. Open the
   [Cluster overview and events](http://localhost:9009/d/cluster-overview)
   dashboard.

The dashboard shows CPU, memory, network, and restart metrics from Prometheus, and
the Kubernetes event log from Loki. Loki keeps events for 7 days.

To query Prometheus directly, forward a local port, and then open
<http://localhost:9090>. Dynamo metric names start with `dynamo_`.

```bash
kubectl --context kind-demo-nvidia-dynamo port-forward -n monitoring \
  svc/prometheus-kube-prometheus-prometheus 9090:9090
```

## Learn more

To learn how Dynamo, Grove, and KAI Scheduler work together, see
[Install Dynamo, Grove, and KAI Scheduler together](docs/install-dynamo-grove-kai.md).

## Deploy an application

Argo CD reads the committed state of this local repository. It doesn't read
uncommitted changes, and you don't need to push.

1. Add an Argo CD `Application` manifest to `argo/apps/`. Set `repoURL` to
   `http://argocd-gitserver.argocd.svc.cluster.local/repo.git`.
2. Commit the change.
3. Run `make deploy`.

To reach a service from your machine, set its type to `NodePort` and use one of
the following ports:

| Local port | `nodePort` |
|---|---|
| 9010 | 30010 |

**Note:** Port mappings are fixed when the cluster is created. To change them,
edit `kind-config.yaml`, run `make delete`, and then run `make start`.

## Contribute

To report a bug or propose a change, see [Contributing](CONTRIBUTING.md). To report a
security problem, see the [security policy](SECURITY.md).

## License

This project is available under the [MIT License](LICENSE).
