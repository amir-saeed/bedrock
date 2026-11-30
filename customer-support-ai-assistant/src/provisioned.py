from support import handle


def lambda_handler(event, context):
    return handle(event, force_tier="advanced")
