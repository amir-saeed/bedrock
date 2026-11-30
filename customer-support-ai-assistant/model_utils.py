"""Load an 8-bit causal chat model and decode generated tokens only."""
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

DEFAULT_MODEL = "Qwen/Qwen2.5-7B-Instruct"


class OptimizedModel:
    def __init__(self, model_id=DEFAULT_MODEL):
        if not torch.cuda.is_available():
            raise RuntimeError("This inference container requires an NVIDIA GPU.")
        self.tokenizer = AutoTokenizer.from_pretrained(model_id)
        self.model = AutoModelForCausalLM.from_pretrained(
            model_id, device_map={"": 0}, torch_dtype=torch.float16,
            quantization_config=BitsAndBytesConfig(load_in_8bit=True),
        ).eval()

    def generate_response(self, prompt, max_tokens):
        messages = [
            {"role": "system", "content": "You provide expert cloud customer support. Give "
             "prioritized diagnostic steps. Never request or repeat personal information or secrets, or claim to make changes."},
            {"role": "user", "content": prompt},
        ]
        inputs = self.tokenizer.apply_chat_template(
            messages, tokenize=True, add_generation_prompt=True,
            return_dict=True, return_tensors="pt",
        ).to(self.model.device)
        with torch.inference_mode():
            outputs = self.model.generate(
                **inputs, max_new_tokens=max_tokens, do_sample=False,
                use_cache=True, max_time=16, pad_token_id=self.tokenizer.eos_token_id,
            )
        new_tokens = outputs[0, inputs["input_ids"].shape[-1]:]
        return self.tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
