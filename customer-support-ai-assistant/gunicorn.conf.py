bind = "0.0.0.0:8080"
workers = 1
threads = 4
timeout = 900


def post_worker_init(worker):
    from serve import load_model

    load_model()
