CLUSTER := demo-nvidia-dynamo

.DEFAULT_GOAL := help
.PHONY: help start stop delete status deploy

help:
	@echo "make start    Create or resume the cluster and install Argo CD"
	@echo "make stop     Stop the cluster and keep its state"
	@echo "make delete   Delete the cluster and all of its data"
	@echo "make status   Show nodes, pods, and Argo CD applications"
	@echo "make deploy   Sync Argo CD with the latest local commit"

include Makefile.kind Makefile.argo

start: argo_start
	@echo "=========================================="
	@echo "Services Started Successfully!"
	@echo "=========================================="
	@echo ""
	@echo "Service Ports:"
	@echo "  • Argo CD: http://localhost:9001 (argo / $(ARGO_PASSWORD))"
	@echo "  • Dynamo:  http://localhost:9002 (can take a few minutes on first start)"
	@echo "  • Grafana: http://localhost:9009 (admin / admin)"
	@echo ""
	@echo "Useful Commands:"
	@echo "  • View status:  make status"
	@echo "  • Stop:         make stop"

stop: kind_stop

delete: kind_delete

status: kind_status argo_status

deploy: argo_deploy
