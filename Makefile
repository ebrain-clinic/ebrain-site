.DEFAULT_GOAL := help

.PHONY: help build validate serve lighthouse clean help

build: ## Realiza o build do projeto
	npm run build

validate: ## Valida a estrutura do projeto
	npm run validate

serve: ## Inicia o servidor de desenvolvimento
	npm run serve

lighthouse: ## Executa o Lighthouse para auditoria de performance
	npm run lighthouse
	
clean: ## Remove a pasta de build (dist)
	node -e "require('node:fs').rmSync('dist', {recursive: true, force: true})"

help: ## Exibe a lista de comandos disponíveis
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z0-9_.-]+:.*##/ {printf "\033[36m%-12s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
