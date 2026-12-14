HANDLERS := build-Classifier build-Processor build-Consumer build-Socket build-ApiHandler

MODULES := app.py domain.py aws_resources.py bedrock_client.py document_classifier.py document_processor.py queue_consumer.py websocket_handler.py

.PHONY: $(HANDLERS)
$(HANDLERS): $(MODULES)
	mkdir -p "$(ARTIFACTS_DIR)"
	cp $(MODULES) "$(ARTIFACTS_DIR)/"
