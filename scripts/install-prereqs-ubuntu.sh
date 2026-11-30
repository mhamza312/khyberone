#!/usr/bin/env bash
# Installs Docker, kubectl and minikube on Ubuntu (x86_64). Review before running; needs sudo.
set -euo pipefail

echo ">>> Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "NOTE: log out and back in (or run 'newgrp docker') so the docker group applies."
fi

echo ">>> kubectl"
if ! command -v kubectl >/dev/null; then
  curl -fsSLo /tmp/kubectl "https://dl.k8s.io/release/$(curl -fsSL https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
  sudo install -o root -g root -m 0755 /tmp/kubectl /usr/local/bin/kubectl
fi

echo ">>> minikube"
if ! command -v minikube >/dev/null; then
  curl -fsSLo /tmp/minikube https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
  sudo install -o root -g root -m 0755 /tmp/minikube /usr/local/bin/minikube
fi

echo ">>> curl + python3 (used by the test scripts)"
sudo apt-get update -y && sudo apt-get install -y curl python3

echo
echo "Done. Next:  minikube start --driver=docker && minikube addons enable metrics-server"
