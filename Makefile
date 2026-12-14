.PHONY: help build validate serve lighthouse clean
help:
	@echo "make build | validate | serve | lighthouse | clean"
build:
	npm run build
validate:
	npm run validate
serve: build
	npm run serve
lighthouse:
	npm run lighthouse
clean:
	node -e "require('node:fs').rmSync('dist', {recursive: true, force: true})"
