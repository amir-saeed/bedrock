FROM pytorch/pytorch:2.7.1-cuda12.6-cudnn9-runtime
WORKDIR /app
RUN pip install --no-cache-dir transformers==4.51.3 accelerate==1.6.0 bitsandbytes==0.46.1 Flask==3.1.3 gunicorn==23.0.0
COPY serve.py model_utils.py gunicorn.conf.py entrypoint.sh ./
RUN chmod +x entrypoint.sh
ENV PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True
EXPOSE 8080
ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["serve"]
