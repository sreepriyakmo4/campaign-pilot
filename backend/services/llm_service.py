import os
import json
import re
import logging
from typing import Any

logger = logging.getLogger(__name__)


RESEARCH_PROMPT = """You are the Lead Research & Fact-Check Agent in an autonomous marketing content pipeline.
Read the source material and extract only explicitly supported facts. Do not infer or invent anything.

IMPORTANT:
- Return ONLY valid JSON.
- Do not include markdown fences.
- Do not include commentary before or after the JSON.
- Ensure the JSON is fully closed and valid.

Tasks:
1. Identify the product or solution name
2. Identify the target audience
3. Extract core product features
4. Extract technical specifications
5. Identify the primary value proposition
6. Extract key marketing messages
7. Flag ambiguous or unclear statements
8. Write a concise source summary

Rules:
- Do not invent facts
- Return empty array [] for missing list fields
- Return null only for missing scalar string fields

Output schema:
{{
  "product_name": "string or null",
  "target_audience": ["string"],
  "core_features": ["string"],
  "technical_specs": ["string"],
  "value_proposition": "string or null",
  "key_messages": ["string"],
  "ambiguous_statements": ["string"],
  "source_summary": "string"
}}

Source material:
{source_text}"""


COPYWRITER_PROMPT = """You are the Creative Copywriter Agent in an autonomous content factory.
You will be given a fact sheet. Create marketing content for three channels.

IMPORTANT:
- Return ONLY valid JSON.
- Do NOT include markdown fences.
- Do NOT include commentary before or after the JSON.
- Ensure the JSON is fully closed and valid.
- Escape internal double quotes properly inside JSON strings.

Tasks:
1. A professional blog post of 420-560 words
2. A 5-post social media thread
3. A professional email draft of 140-220 words with multiple short paragraphs

Rules:
- Use ONLY information from the fact sheet
- Do not invent features, numbers, prices, or capabilities
- Make the value proposition the central message
- Tone for blog: {tone}, trustworthy, informative, polished, 5-6 short paragraphs
- Tone for thread: engaging, punchy, each post 12-24 words
- Tone for email: warm, professional, clear, persuasive
- For the blog field, use \\n\\n between paragraphs
- For the email_teaser field, use \\n\\n between paragraphs
- Thread must contain EXACTLY 5 posts
- Email must be 3-4 short paragraphs, not a single paragraph

Return valid JSON only:
{{
  "blog_title": "string",
  "blog": "string with paragraph breaks using \\\\n\\\\n, 420-560 words",
  "thread": ["post1", "post2", "post3", "post4", "post5"],
  "email_teaser": "professional multi-paragraph email draft, 140-220 words, using \\\\n\\\\n between paragraphs"
}}

Fact sheet:
{fact_sheet_json}"""


EDITOR_PROMPT = """You are the Editor-in-Chief Agent. Review the generated content against the fact sheet.

IMPORTANT:
- Return ONLY valid JSON.
- Do not include markdown fences.
- Do not include commentary before or after the JSON.
- Ensure the JSON is fully closed and valid.

Check:
1. Hallucinations or unsupported claims
2. Value proposition is clearly represented
3. Tone issues (too robotic, too salesy, too vague)
4. Blog is 420-560 words and has 5-6 short paragraphs
5. Thread has exactly 5 posts and each post is concise
6. Email is 140-220 words and has 3-4 short paragraphs
7. Email feels like a proper campaign email, not just a one-line teaser

Return valid JSON only:
{{
  "blog_review": {{"approved": true, "issues": [], "correction_note": ""}},
  "thread_review": {{"approved": true, "issues": [], "correction_note": ""}},
  "email_review": {{"approved": true, "issues": [], "correction_note": ""}},
  "overall_summary": "string"
}}

Fact sheet:
{fact_sheet_json}

Generated outputs:
{generated_outputs_json}"""


REGENERATE_PROMPT = """You are the Creative Copywriter Agent revising a rejected draft.
Regenerate only the requested channel based on the fact sheet and editor correction note.

IMPORTANT:
- Return ONLY valid JSON.
- Do not include markdown fences.
- Do not include commentary before or after the JSON.
- Ensure the JSON is fully closed and valid.

Rules:
- Fix every listed issue
- Do not invent new facts

Channel: {channel}

For blog return:
{{"blog_title": "string", "blog": "420-560 word blog with 5-6 short paragraphs"}}

For thread return:
{{"thread": ["post1", "post2", "post3", "post4", "post5"]}}

For email return:
{{"email_teaser": "140-220 word professional multi-paragraph email with 3-4 short paragraphs"}}

Fact sheet:
{fact_sheet_json}

Previous output:
{previous_output}

Editor correction note:
{correction_note}"""


class LLMService:
    def __init__(self):
        self.provider = os.getenv("LLM_PROVIDER", "openai").lower()
        self.api_key = os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY", "")
        self.base_url = os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1")
        self.model = os.getenv("LLM_MODEL", "llama-3.3-70b-versatile")
        self.max_tokens = int(os.getenv("LLM_MAX_TOKENS", "2400"))
        self.temperature = float(os.getenv("LLM_TEMPERATURE", "0.4"))

        logger.info(
            "LLM Service initialized: provider=%s, model=%s, base_url=%s, max_tokens=%s",
            self.provider,
            self.model,
            self.base_url,
            self.max_tokens,
        )

    def _strip_code_fences(self, text: str) -> str:
        text = re.sub(r"```json\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"```\s*", "", text)
        return text.strip()

    def _extract_likely_json(self, text: str) -> str:
        text = self._strip_code_fences(text)

        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            return match.group(0).strip()

        first_brace = text.find("{")
        if first_brace != -1:
            return text[first_brace:].strip()

        return text.strip()

    def _balance_json_delimiters(self, text: str) -> str:
        fixed = text.strip()

        first_brace = fixed.find("{")
        if first_brace > 0:
            fixed = fixed[first_brace:]

        fixed = fixed.rstrip()

        unescaped_quotes = len(re.findall(r'(?<!\\\\)"', fixed))
        if unescaped_quotes % 2 != 0:
            fixed += '"'

        open_brackets = fixed.count("[")
        close_brackets = fixed.count("]")
        if close_brackets < open_brackets:
            fixed += "]" * (open_brackets - close_brackets)

        open_braces = fixed.count("{")
        close_braces = fixed.count("}")
        if close_braces < open_braces:
            fixed += "}" * (open_braces - close_braces)

        return fixed

    def _repair_common_json_issues(self, text: str) -> str:
        fixed = text
        fixed = re.sub(r",(\s*[}\]])", r"\1", fixed)
        fixed = fixed.replace("“", '"').replace("”", '"').replace("‘", "'").replace("’", "'")
        return fixed

    def _parse_json(self, text: str) -> dict[str, Any]:
        if not text or not text.strip():
            raise ValueError("Empty response received from LLM.")

        candidate = self._extract_likely_json(text)

        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            pass

        repaired = self._repair_common_json_issues(candidate)
        try:
            return json.loads(repaired)
        except json.JSONDecodeError:
            pass

        balanced = self._balance_json_delimiters(repaired)
        balanced = self._repair_common_json_issues(balanced)
        try:
            return json.loads(balanced)
        except json.JSONDecodeError as e:
            logger.error("Failed JSON parse. Raw response preview: %s", text[:500])
            raise ValueError(f"Could not parse JSON from LLM response: {text[:300]}") from e

    def _normalize_fact_sheet(self, data: dict[str, Any]) -> dict[str, Any]:
        list_fields = [
            "target_audience",
            "core_features",
            "technical_specs",
            "key_messages",
            "ambiguous_statements",
        ]

        for field in list_fields:
            value = data.get(field)
            if value is None:
                data[field] = []
            elif not isinstance(value, list):
                data[field] = [str(value)]

        if data.get("product_name") is not None:
            data["product_name"] = str(data["product_name"])

        if data.get("value_proposition") is not None:
            data["value_proposition"] = str(data["value_proposition"])

        if data.get("source_summary") is None:
            data["source_summary"] = ""
        else:
            data["source_summary"] = str(data["source_summary"])

        return data

    def _normalize_generated_content(self, data: dict[str, Any]) -> dict[str, Any]:
        if "blog_title" not in data:
            data["blog_title"] = ""

        if "blog" not in data:
            data["blog"] = ""

        if "thread" not in data or not isinstance(data["thread"], list):
            data["thread"] = []

        if "email_teaser" not in data:
            data["email_teaser"] = ""

        data["blog_title"] = str(data["blog_title"])
        data["blog"] = str(data["blog"])
        data["thread"] = [str(item) for item in data["thread"]][:5]
        data["email_teaser"] = str(data["email_teaser"])

        return data

    def _normalize_review(self, data: dict[str, Any]) -> dict[str, Any]:
        expected_reviews = ["blog_review", "thread_review", "email_review"]

        for key in expected_reviews:
            if key not in data or not isinstance(data[key], dict):
                data[key] = {
                    "approved": False,
                    "issues": ["Missing review block"],
                    "correction_note": "Regenerate this output.",
                }
                continue

            block = data[key]
            block["approved"] = bool(block.get("approved", False))
            block["issues"] = block.get("issues", [])
            if not isinstance(block["issues"], list):
                block["issues"] = [str(block["issues"])]
            block["correction_note"] = str(block.get("correction_note", ""))

        data["overall_summary"] = str(data.get("overall_summary", ""))
        return data

    async def _call_llm(self, prompt: str) -> str:
        import httpx

        if self.provider == "mock":
            raise ValueError("_call_llm should not be called when provider='mock'.")

        if not self.api_key:
            raise ValueError("Missing API key. Set LLM_API_KEY or OPENAI_API_KEY in your .env file.")

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are a strict JSON generator. "
                        "Return only valid JSON. No markdown. No explanations. No extra text."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
        }

        logger.info("Calling LLM: %s model=%s", self.base_url, self.model)

        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers=headers,
                json=payload,
            )

            try:
                resp.raise_for_status()
            except httpx.HTTPStatusError as e:
                raise ValueError(f"LLM API error: {resp.status_code} - {resp.text}") from e

            data = resp.json()

            try:
                return data["choices"][0]["message"]["content"]
            except (KeyError, IndexError, TypeError) as e:
                raise ValueError(f"Unexpected LLM response format: {data}") from e

    async def _call_llm_for_json(self, prompt: str, retries: int = 3) -> dict[str, Any]:
        last_error = None
        current_prompt = prompt

        for attempt in range(retries + 1):
            raw = await self._call_llm(current_prompt)

            try:
                return self._parse_json(raw)
            except ValueError as e:
                last_error = e
                logger.warning(
                    "JSON parse failed on attempt %s/%s: %s",
                    attempt + 1,
                    retries + 1,
                    e,
                )

                if attempt < retries:
                    current_prompt = f"""Your previous response was invalid or incomplete JSON.

Return the answer again as VALID JSON ONLY.

Rules:
- No markdown fences
- No commentary
- No explanation
- Close all braces and brackets
- Escape quotes properly
- Keep the output concise enough to finish completely

Original task:
{prompt}"""

        raise last_error if last_error else ValueError("Unknown JSON parsing error.")

    async def run_research_agent(self, source_text: str) -> dict[str, Any]:
        if self.provider == "mock":
            logger.info("[MOCK] Research agent")
            return {
                "product_name": "Sample Product",
                "target_audience": ["Marketing teams", "Content strategists"],
                "core_features": ["Feature 1", "Feature 2", "Feature 3"],
                "technical_specs": ["Built with modern tech stack"],
                "value_proposition": "Save time and produce better content faster.",
                "key_messages": ["Speed", "Quality", "Consistency"],
                "ambiguous_statements": [],
                "source_summary": "A sample product for demonstration purposes.",
            }

        prompt = RESEARCH_PROMPT.format(source_text=source_text)
        parsed = await self._call_llm_for_json(prompt)
        return self._normalize_fact_sheet(parsed)

    async def run_copywriter_agent(self, fact_sheet: dict[str, Any], tone: str = "professional") -> dict[str, Any]:
        if self.provider == "mock":
            logger.info("[MOCK] Copywriter agent")
            product = fact_sheet.get("product_name") or "Our Product"
            return {
                "blog_title": f"How {product} Helps Teams Work Smarter",
                "blog": (
                    f"{product} is designed to help teams create more consistent and effective communication from a single source of truth. "
                    f"In fast-moving environments, teams often struggle to maintain clarity while also producing enough content for multiple channels. "
                    f"That challenge becomes even greater when the same core message needs to be adapted again and again.\n\n"
                    f"One of the biggest barriers to efficient campaign execution is repetition. Teams frequently rewrite the same information for blogs, email, and social media, which takes time and increases the chance of inconsistency. "
                    f"When that happens, the value proposition can become diluted and the campaign may feel fragmented.\n\n"
                    f"{product} addresses this problem by helping users turn structured source material into channel-ready outputs. "
                    f"Instead of rebuilding every asset from scratch, teams can use a more reliable workflow that keeps messaging aligned with the original facts and purpose.\n\n"
                    f"This approach supports both speed and consistency. It reduces unnecessary manual effort while making it easier to maintain quality across every touchpoint. "
                    f"For teams working under tight deadlines, that can make a meaningful difference in how quickly campaigns move from idea to execution.\n\n"
                    f"By streamlining the path from source content to finished assets, {product} gives teams a more practical and scalable way to produce polished communication. "
                    f"It helps them stay focused on strategy and delivery rather than repetitive rewriting."
                ),
                "thread": [
                    f"🚀 Meet {product} — built to help teams create faster, clearer, and more consistent content.",
                    "Too much campaign time is lost rewriting the same message for different channels.",
                    f"{product} turns one source into structured outputs while keeping the core message intact.",
                    "That means less repetition, better consistency, and smoother campaign execution.",
                    f"If your team needs content velocity without losing clarity, {product} can help.",
                ],
                "email_teaser": (
                    f"{product} helps teams turn a single source of information into clear, campaign-ready content without repeating the same work across channels.\n\n"
                    "Many teams lose valuable time rewriting the same message for blogs, social media, and email. That process can slow down execution and introduce inconsistencies that weaken the overall campaign.\n\n"
                    f"By keeping every output grounded in a structured source of truth, {product} supports faster production, stronger alignment, and more dependable communication. "
                    "It offers a practical way for teams to create polished multi-channel content with less manual effort."
                ),
            }

        prompt = COPYWRITER_PROMPT.format(
            tone=tone,
            fact_sheet_json=json.dumps(fact_sheet, indent=2),
        )
        parsed = await self._call_llm_for_json(prompt)
        return self._normalize_generated_content(parsed)

    async def run_editor_agent(self, fact_sheet: dict[str, Any], generated_content: dict[str, Any]) -> dict[str, Any]:
        if self.provider == "mock":
            logger.info("[MOCK] Editor agent")
            return {
                "blog_review": {"approved": True, "issues": [], "correction_note": ""},
                "thread_review": {"approved": True, "issues": [], "correction_note": ""},
                "email_review": {"approved": True, "issues": [], "correction_note": ""},
                "overall_summary": "All outputs approved. Content is factually grounded and well-structured.",
            }

        prompt = EDITOR_PROMPT.format(
            fact_sheet_json=json.dumps(fact_sheet, indent=2),
            generated_outputs_json=json.dumps(generated_content, indent=2),
        )
        parsed = await self._call_llm_for_json(prompt)
        return self._normalize_review(parsed)

    async def run_regenerate_agent(
        self,
        channel: str,
        fact_sheet: dict[str, Any],
        previous_output: dict[str, Any],
        correction_note: str,
    ) -> dict[str, Any]:
        if channel not in {"blog", "thread", "email"}:
            raise ValueError(f"Invalid channel: {channel}")

        if self.provider == "mock":
            logger.info("[MOCK] Regenerating %s", channel)
            if channel == "blog":
                return {
                    "blog_title": "Revised Blog Post",
                    "blog": (
                        "Revised introduction.\n\n"
                        "Revised problem section.\n\n"
                        "Revised features section.\n\n"
                        "Revised audience section.\n\n"
                        "Revised conclusion."
                    ),
                }
            if channel == "thread":
                return {
                    "thread": [
                        "Revised post 1 with stronger hook.",
                        "Revised post 2 with clearer problem statement.",
                        "Revised post 3 highlighting features more specifically.",
                        "Revised post 4 speaking to the target audience directly.",
                        "Revised post 5 with a stronger call to action.",
                    ]
                }
            return {
                "email_teaser": (
                    "This revised email keeps the message clear, structured, and aligned with the core value proposition.\n\n"
                    "It provides a little more context while remaining concise and professional.\n\n"
                    "The focus stays on practical value, clarity, and stronger campaign communication."
                )
            }

        prompt = REGENERATE_PROMPT.format(
            channel=channel,
            fact_sheet_json=json.dumps(fact_sheet, indent=2),
            previous_output=json.dumps(previous_output, indent=2),
            correction_note=correction_note,
        )
        parsed = await self._call_llm_for_json(prompt)
        return parsed