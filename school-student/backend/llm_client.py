"""
DeepSeek V4 Flash 客户端 — 兼容 OpenAI SDK
"""
import os
import json
import logging
from pathlib import Path
from dotenv import load_dotenv
from openai import AsyncOpenAI

# 加载 .env 文件（如果存在）
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(env_path)

logger = logging.getLogger(__name__)

# 从环境变量读取配置（在 .env 或系统环境变量中设置）
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "sk-your-key-here")
DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1")

client = AsyncOpenAI(api_key=DEEPSEEK_API_KEY, base_url=DEEPSEEK_BASE_URL)
MODEL = "deepseek-v4-flash"


class DeepSeekClient:
    """DeepSeek V4 Flash 封装"""

    async def chat_stream(self, messages: list, tools: list = None):
        """流式调用 LLM，返回 streaming response"""
        kwargs = {
            "model": MODEL,
            "messages": messages,
            "stream": True,
            "temperature": 0.7,
        }
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"

        try:
            response = await client.chat.completions.create(**kwargs)
            return response
        except Exception as e:
            logger.error(f"LLM 调用失败: {e}")
            raise

    async def chat(self, messages: list, tools: list = None):
        """非流式调用 LLM"""
        kwargs = {
            "model": MODEL,
            "messages": messages,
            "stream": False,
            "temperature": 0.7,
        }
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"

        try:
            response = await client.chat.completions.create(**kwargs)
            return response
        except Exception as e:
            logger.error(f"LLM 调用失败: {e}")
            raise


llm = DeepSeekClient()
