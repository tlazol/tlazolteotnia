#!/usr/bin/env python3
"""Stop hook: 最後の返事が英語なら止めて、日本語で書き直させる。"""
import json
import re
import sys

MIN_LATIN = 30       # これより英字が少ない短い返事は判定しない
MAX_JA_RATIO = 0.15  # 日本語文字の割合がこれ未満なら英語とみなす


def last_reply_text(data):
    text = data.get("last_assistant_message")
    if isinstance(text, str) and text.strip():
        return text
    path = data.get("transcript_path")
    if not path:
        return ""
    parts = []
    try:
        with open(path, encoding="utf-8") as f:
            lines = f.readlines()
    except OSError:
        return ""
    # 末尾から、最後のユーザー発言（tool_result 以外）までの assistant テキストを集める
    for line in reversed(lines):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        msg = d.get("message") or {}
        content = msg.get("content")
        if d.get("type") == "user":
            if isinstance(content, str) or not any(
                isinstance(c, dict) and c.get("type") == "tool_result" for c in content or []
            ):
                break
            continue
        if d.get("type") == "assistant" and isinstance(content, list):
            for c in reversed(content):
                if isinstance(c, dict) and c.get("type") == "text":
                    parts.append(c.get("text", ""))
    return "\n".join(reversed(parts))


def is_english(text):
    t = re.sub(r"```.*?```", " ", text, flags=re.S)  # コードブロック
    t = re.sub(r"`[^`]*`", " ", t)                    # インラインコード
    t = re.sub(r"https?://\S+", " ", t)               # URL
    t = re.sub(r"\S+/\S+", " ", t)                    # パス
    ja = len(re.findall(r"[぀-ヿ一-鿿ｦ-ﾟ]", t))
    latin = len(re.findall(r"[A-Za-z]", t))
    if latin < MIN_LATIN:
        return False
    return ja / (ja + latin) < MAX_JA_RATIO


def main():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return
    if data.get("stop_hook_active"):
        return  # 書き直し後の再チェックで無限ループしないように
    if is_english(last_reply_text(data)):
        print(json.dumps({
            "decision": "block",
            "reason": "直前の返事が英語でした。同じ内容を自然な日本語に書き直して、もう一度返事してください（コードやコマンドはそのままでOK）。",
        }, ensure_ascii=False))


if __name__ == "__main__":
    main()
