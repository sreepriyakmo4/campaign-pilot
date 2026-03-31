import io
import json
import zipfile
from models.schemas import FactSheet, GeneratedContent, ReviewResult


def build_zip(fact_sheet: FactSheet, content: GeneratedContent, review: ReviewResult) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("fact_sheet.json", json.dumps(fact_sheet.model_dump(), indent=2))
        zf.writestr("blog.md", f"# {content.blog_title}\n\n{content.blog}")
        thread_txt = "\n\n---\n\n".join([f"Post {i+1}:\n{post}" for i, post in enumerate(content.thread)])
        zf.writestr("thread.txt", thread_txt)
        zf.writestr("email.txt", content.email_teaser)
        zf.writestr("review_report.json", json.dumps(review.model_dump(), indent=2))
    return buffer.getvalue()