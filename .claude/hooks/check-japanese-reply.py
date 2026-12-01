#!/usr/bin/env python3
"""Stop hook: 最後の返事が英語なら止めて、日本語で書き直させる。"""
import json
import re
import sys

MIN_PROSE_WORDS = 8  # 英語の文章がこれより少ない返事は判定しない
JA_PER_WORD = 1.0    # 日本語文字数 < 英文の単語数 × これ なら英語とみなす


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


JA_CHAR = r"[぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ]"
# 英語の「文章」とみなす連続単語（スペース区切りで MIN_RUN 語以上続くもの）
WORD = r"[A-Za-z][a-z]*(?:'[a-z]+)?"
PROSE_RUN = re.compile(WORD + r"(?:[,;:]?[ \t]{1,2}" + WORD + r"){3,}")  # 4 語以上


def strip_non_prose(text):
    t = re.sub(r"```.*?```", " ", text, flags=re.S)           # コードブロック
    t = re.sub(r"`[^`\n]*`", " ", t)                           # インラインコード
    t = re.sub(r"https?://\S+|[\w.+-]+@[\w.-]+", " ", t)      # URL・メール
    t = re.sub(r"[\w.~-]*(?:/[\w.~-]+)+/?", " ", t)            # パス（ASCII のみ）
    t = re.sub(r"\b\w*(?:[._]\w+)+\b", " ", t)                 # file.ext, snake_case, a.b.c
    t = re.sub(r"\b[A-Za-z]*[a-z][A-Z]\w*\b", " ", t)          # camelCase / PascalCase
    t = re.sub(r"\b[A-Z0-9]{2,}\b", " ", t)                    # 略語・定数
    t = re.sub(r"^\s*\|.*\|\s*$", " ", t, flags=re.M)          # 表の行
    return t


def is_english(text):
    t = strip_non_prose(text)
    ja = len(re.findall(JA_CHAR, t))
    prose_words = sum(len(m.group(0).split()) for m in PROSE_RUN.finditer(t))
    if prose_words < MIN_PROSE_WORDS:
        return False
    # 日本語の文なら、英単語 1 語あたり日本語文字が数文字はある
    return ja < prose_words * JA_PER_WORD


def main():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return
    if not isinstance(data, dict) or data.get("stop_hook_active"):
        return  # 書き直し後の再チェックで無限ループしないように
    if is_english(last_reply_text(data)):
        print(json.dumps({
            "decision": "block",
            "reason": "直前の返事が英語でした。同じ内容を自然な日本語に書き直して、もう一度返事してください（コードやコマンドはそのままでOK）。",
        }, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass  # フックの不具合で返事を止めない
