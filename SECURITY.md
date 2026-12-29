# Security Policy

## Report a vulnerability

Don't open a public issue for a security problem. Instead, report it privately:

1. On the repository's **Security** tab, click **Report a vulnerability**.
1. Describe the steps to reproduce the problem and the impact that you expect.

## Supported versions

Only the latest commit on the `main` branch receives security fixes.

## Known limitations

This project is a demo for local development. By design, Argo CD runs over HTTP with
anonymous administrator access, and Argo CD and Grafana use default passwords. The
ports listen only on `127.0.0.1`. Don't expose the cluster to a network.
