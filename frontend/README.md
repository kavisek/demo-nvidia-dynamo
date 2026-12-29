# Frontend

A Next.js application with two tabs:

- **App** shows a tile for each application that the cluster exposes on your
  computer, with its current status. Click a tile to open the application.
- **Chat** sends messages to your Dynamo deployment.

The **Chat** tab has the following features:

- Replies that stream in as Dynamo generates them.
- A list of chats, which the browser keeps in its local storage.
- Controls for the model, temperature, and maximum number of tokens.
- Statistics for each reply: time to first token, total time, token counts, and
  tokens per second.

**Note:** The deployment in `dynamo/mocker/` simulates a model, so its replies are
random text.

## Before you begin

Install Node.js 26, and then start the cluster from the repository root with
`make start`.

## Run the application

1. In the `frontend` directory, install the dependencies and start the server:

   ```bash
   npm install
   npm run dev
   ```

1. Open <http://localhost:9000>.

The browser calls the application's API routes, and the server calls Dynamo:

| Route | Dynamo endpoint |
|---|---|
| `POST /api/chat` | `POST /v1/chat/completions` |
| `GET /api/models` | `GET /v1/models` |

`GET /api/apps` checks the health of each application on the **App** tab.

To chat with another deployment, set `DYNAMO_URL`. The default is
`http://127.0.0.1:9002`.

```bash
DYNAMO_URL=http://127.0.0.1:8000 npm run dev
```

## Add a tile

The tiles aren't discovered automatically. After you expose another application
from the cluster, add it to `CLUSTER_APPS` in `src/lib/apps.ts`.

## Run the checks

```bash
npm run lint
npx tsc --noEmit
npm test
```
