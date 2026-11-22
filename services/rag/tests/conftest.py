import os

# Configure before app imports. Never use a developer's real service credential in tests.
os.environ["INTERNAL_SERVICE_TOKEN"] = "phase18-test-internal-token-with-32-characters"
