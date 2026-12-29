# Contributing

This page describes how to set up the project, check your changes, and open a pull
request.

## Set up the project

1. Fork the repository, and then clone your fork.
1. Start the cluster. For requirements, see the [README](README.md).

   ```bash
   make start
   ```

1. Start the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Check your changes

In the `frontend` directory, run the following commands:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

To test a change to the cluster, commit it locally, and then run `make deploy`.
Argo CD deploys only committed changes.

## Open a pull request

1. For anything larger than a small fix, open an issue first to discuss it.
1. Create a branch, and make your change.
1. Write commit subjects in the imperative mood, such as "Add a Grafana dashboard".
1. Open a pull request against `main`, and fill in the template.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Your contributions are licensed under the project's [MIT License](LICENSE).
