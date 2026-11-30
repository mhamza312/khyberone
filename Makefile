
.PHONY: admin help setup build up down logs ps test smoke loadtest k8s-deploy k8s-destroy k8s-forward k8s-scale-test sync-common clean

help:           ## Show targets
	@grep -E '^[a-z0-9-]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*##/ -/'

admin:          ## Create/promote an administrator (hidden password prompt)
	./scripts/create-admin.sh

setup:          ## Generate .env with random secrets (no-op if it exists)
	./scripts/setup-env.sh

build: setup    ## Build all Docker images
	docker compose build

up: setup       ## Start the whole stack with Docker Compose
	docker compose up -d --build
	@echo "KhyberOne: http://localhost:$${GATEWAY_PORT:-8080}"

down:           ## Stop the stack (keeps database volume)
	docker compose down

logs:           ## Follow logs of all containers
	docker compose logs -f --tail=100

ps:             ## Container status
	docker compose ps

test:           ## Unit tests of every service (no dependencies needed)
	@for s in services/*; do echo "== $$s"; (cd $$s && node --test) || exit 1; done

smoke:          ## End-to-end test against http://localhost:8080
	./scripts/smoke-test.sh

loadtest:       ## Basic load test (2000 requests, 40 concurrent)
	./scripts/loadtest.sh

k8s-deploy:     ## Build images, load into local cluster, deploy to Kubernetes
	./scripts/k8s-deploy.sh

k8s-forward:    ## Expose the Kubernetes gateway on http://localhost:8080
	kubectl -n khyberone port-forward svc/gateway 8080:80

k8s-scale-test: ## Scale + self-healing demo (needs k8s-forward running)
	./scripts/k8s-scale-test.sh

k8s-destroy:    ## Remove KhyberOne from the cluster
	./scripts/k8s-destroy.sh

sync-common:    ## Re-copy _common/*.js into each service after editing them
	./scripts/sync-common.sh

clean:          ## Stop stack and delete the database volume
	docker compose down -v
