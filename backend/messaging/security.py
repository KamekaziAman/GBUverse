import re
from pathlib import Path
from django.db.models import Q
from rest_framework.exceptions import ValidationError
from moderation.models import UserBlock
from profiles.models import Follow

ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_FILE_EXTS = {'.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.xlsx', '.csv', '.zip'}
ALLOWED_IMAGE_MIMES = {
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
}
ALLOWED_FILE_MIMES = {
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv',
    'application/csv',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
}

MAX_IMAGE_BYTES = 5 * 1024 * 1024   # 5 MB
MAX_FILE_BYTES = 10 * 1024 * 1024   # 10 MB
MAX_MESSAGE_LENGTH = 4000

DANGEROUS_SIGNATURES = (
    b'MZ',       # Windows PE executable
    b'\x7fELF',  # ELF executable
    b'#!',       # Shell script
    b'<?php',    # PHP script
)


def sanitize_message_text(raw_text, max_length=MAX_MESSAGE_LENGTH):
    """Strip unsafe control characters and enforce length limits without corrupting newlines/emojis."""
    if raw_text is None:
        return ''
    text = str(raw_text).replace('\x00', '')
    # Strip ASCII control characters except \n (10), \r (13), \t (9)
    text = re.sub(r'[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
    text = text.strip()
    if len(text) > max_length:
        raise ValidationError(f"Message exceeds maximum length of {max_length} characters.")
    return text


def sanitize_emoji(raw_emoji):
    emoji = (raw_emoji or '').strip()
    if not emoji or len(emoji) > 16 or '<' in emoji or '>' in emoji:
        raise ValidationError("Invalid emoji reaction.")
    return emoji


def validate_uploaded_attachment(upload):
    """Validate attachment extension, size, MIME type, and basic magic bytes."""
    if not upload:
        raise ValidationError("No file provided.")

    filename = Path(upload.name).name
    ext = Path(filename).suffix.lower()
    content_type = (getattr(upload, 'content_type', '') or '').split(';')[0].strip().lower()

    if ext in ALLOWED_IMAGE_EXTS:
        kind = 'image'
        if upload.size > MAX_IMAGE_BYTES:
            raise ValidationError("Image attachment must be 5 MB or smaller.")
        if content_type and content_type not in ALLOWED_IMAGE_MIMES:
            raise ValidationError("Invalid image MIME type.")
    elif ext in ALLOWED_FILE_EXTS:
        kind = 'file'
        if upload.size > MAX_FILE_BYTES:
            raise ValidationError("File attachment must be 10 MB or smaller.")
        if content_type and content_type not in ALLOWED_FILE_MIMES:
            raise ValidationError("Unsupported file MIME type.")
    else:
        raise ValidationError(
            "Unsupported file type. Allowed images: JPG, PNG, WebP, GIF. Allowed files: PDF, DOC, DOCX, PPT, PPTX, XLSX, CSV, TXT, ZIP."
        )

    if upload.size == 0:
        raise ValidationError("Uploaded file is empty.")

    # Inspect leading bytes for executable/script payloads
    pos = upload.tell() if hasattr(upload, 'tell') else None
    header = upload.read(512)
    if pos is not None and hasattr(upload, 'seek'):
        upload.seek(pos)

    if any(header.startswith(sig) for sig in DANGEROUS_SIGNATURES):
        raise ValidationError("Executable or script files are not allowed.")

    lower_head = header.lstrip().lower()
    if ext != '.txt' and (
        lower_head.startswith(b'<script')
        or lower_head.startswith(b'<svg')
        or lower_head.startswith(b'<!doctype html')
        or lower_head.startswith(b'<html')
    ):
        raise ValidationError("HTML or SVG scripts cannot be uploaded as attachments.")

    return kind, filename[:255], content_type[:120]


def is_blocked_between(user_a_id, user_b_id):
    if not user_a_id or not user_b_id or user_a_id == user_b_id:
        return False
    return UserBlock.objects.filter(
        Q(blocker_id=user_a_id, blocked_id=user_b_id)
        | Q(blocker_id=user_b_id, blocked_id=user_a_id)
    ).exists()


def get_block_sets(user_id):
    """Returns (blocked_by_me_ids: set[int], blocked_me_ids: set[int])."""
    if not user_id:
        return set(), set()
    blocked_by_me = set(
        UserBlock.objects.filter(blocker_id=user_id).values_list('blocked_id', flat=True)
    )
    blocked_me = set(
        UserBlock.objects.filter(blocked_id=user_id).values_list('blocker_id', flat=True)
    )
    return blocked_by_me, blocked_me


def are_mutual_followers(user_a_id, user_b_id):
    if not user_a_id or not user_b_id or user_a_id == user_b_id:
        return False
    return (
        Follow.objects.filter(follower_id=user_a_id, following_id=user_b_id).exists()
        and Follow.objects.filter(follower_id=user_b_id, following_id=user_a_id).exists()
    )


def get_mutual_follow_ids(user_id):
    if not user_id:
        return set()
    following_ids = set(Follow.objects.filter(follower_id=user_id).values_list('following_id', flat=True))
    if not following_ids:
        return set()
    follower_ids = set(
        Follow.objects.filter(following_id=user_id, follower_id__in=following_ids).values_list('follower_id', flat=True)
    )
    return follower_ids

