# Install Dynamo, Grove, and KAI Scheduler Together

This page describes how to install NVIDIA Dynamo alongside Grove and KAI
Scheduler, and how this repository configures them.

- **Dynamo** serves inference requests and manages model workers.
- **Grove** orchestrates workloads that are made up of several pods.
- **KAI Scheduler** places the pods of a Grove workload as a group.

## Choose an installation option

There are two ways to enable Grove and KAI Scheduler. You choose one with the
flags that you set when you install the Dynamo platform chart.

| Option | What it does | Recommended for |
|---|---|---|
| `install=true` | Dynamo installs and manages Grove and KAI Scheduler as bundled subcharts. This is the simplest path. | Development and testing |
| `enabled=true` | Tells Dynamo that Grove and KAI Scheduler are already installed and externally managed. Use this option to manage their lifecycle independently or share them across namespaces. | Production |

This repository uses `install=true`, so that one Argo CD application installs and
upgrades all three components together.

### Option 1: Let Dynamo install Grove and KAI Scheduler

```bash
helm fetch https://helm.ngc.nvidia.com/nvidia/ai-dynamo/charts/dynamo-platform-1.8.0.tgz

helm install dynamo-platform dynamo-platform-1.8.0.tgz \
  --namespace dynamo-system \
  --create-namespace \
  --set "global.grove.install=true" \
  --set "global.kai-scheduler.install=true" \
  --set-string "kai-scheduler.scheduler.args.default-staleness-grace-period=-1s"
```

### Option 2: Use existing Grove and KAI Scheduler installations

Install Grove and KAI Scheduler first, and then install Dynamo:

```bash
helm fetch https://helm.ngc.nvidia.com/nvidia/ai-dynamo/charts/dynamo-platform-1.8.0.tgz

helm install dynamo-platform dynamo-platform-1.8.0.tgz \
  --namespace dynamo-system \
  --create-namespace \
  --set "global.grove.enabled=true" \
  --set "global.kai-scheduler.enabled=true"
```

**Caution:** Don't run these Helm commands against the cluster in this
repository. Argo CD already manages these components there.

## How this repository installs the components

The Argo CD application in `argo/apps/dynamo-platform.yaml` installs the Dynamo
platform chart in the `dynamo-system` namespace. The chart bundles the following
versions:

| Component | Version |
|---|---|
| Dynamo platform | 1.8.0 |
| Grove | v0.2.1-beta1 |
| KAI Scheduler | v0.19.1 |

The application sets the same values as [Option 1](#option-1-let-dynamo-install-grove-and-kai-scheduler),
and adds the following settings that Argo CD needs:

| Setting | Reason |
|---|---|
| `skipCrds: true` | Each component installs its own CRDs. This setting stops Argo CD from reverting the webhook namespace that Grove sets on its CRD. |
| `grove.webhookServerSecret.enabled: false` | Stops each sync from overwriting Grove's webhook certificates with an empty Secret. |
| `kai-scheduler.kaiConfigDeployer.enabled: false` and `kai-scheduler.kaiConfig.render: true` | Lets Argo CD track the KAI Scheduler configuration. |

To install the components, run `make start`.

**Caution:** Before you remove Grove or switch installation options, delete every
`DynamoGraphDeployment` resource. Grove must be running to clean up its
workloads.

## Verify the installation

1. Check that the Argo CD applications are synced and healthy:

   ```bash
   make status
   ```

1. Check that KAI Scheduler has the Dynamo queues:

   ```bash
   kubectl --context kind-demo-nvidia-dynamo get queues.scheduling.run.ai
   ```

   The output includes `dynamo-default` and `dynamo`.

1. Check which scheduler the Dynamo pods use:

   ```bash
   kubectl --context kind-demo-nvidia-dynamo get pods -n dynamo \
     -o custom-columns=NAME:.metadata.name,SCHEDULER:.spec.schedulerName
   ```

   The `SCHEDULER` column shows `kai-scheduler`.

**Note:** Dynamo sets the orchestrator when it creates a deployment. To move an
existing deployment to Grove, delete its `DynamoGraphDeployment` resource. Argo CD
then recreates it with Grove and KAI Scheduler.

## What's next

- [Dynamo multinode orchestration](https://github.com/ai-dynamo/dynamo/blob/v1.8.0/docs/fern/pages/kubernetes/installation/multinode-orchestration.md)
- [Grove installation](https://github.com/ai-dynamo/grove/blob/main/docs/installation.md)
- [KAI Scheduler with Argo CD](https://github.com/kai-scheduler/KAI-Scheduler/blob/v0.19.1/docs/gitops/README.md)
