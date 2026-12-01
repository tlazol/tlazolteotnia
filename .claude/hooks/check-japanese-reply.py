#!/usr/bin/env python3
"""返事が英語になっていないかチェックするフック。

  stop     : Stop フック。最後の返事が英語なら止めて、日本語で書き直させる。
  pretool  : PreToolUse フック。ツール実行の直前に書いた途中経過が英語なら、
             そのツール実行を差し戻して、日本語で言い直してから再実行させる。
"""
import json
import re
import sys

JA_PER_WORD = 1.0  # 日本語文字数 < 英文の単語数 × これ なら英語とみなす
MIN_PROSE_WORDS = {"stop": 8, "pretool": 6}  # 英文がこれより少なければ判定しない
TAIL_BYTES = 512 * 1024  # transcript は末尾だけ読む

JA_CHAR = r"[぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ]"
WORD = r"[A-Za-z][a-z]*(?:'[a-z]+)?"
# 英語の「文章」とみなすのはスペース区切りで 4 語以上続く部分
PROSE_RUN = re.compile(WORD + r"(?:[,;:]?[ \t]{1,2}" + WORD + r"){3,}")


def read_transcript_tail(path):
    try:
        with open(path, "rb") as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - TAIL_BYTES))
            lines = f.read().decode("utf-8", "replace").splitlines()
    except (OSError, TypeError):
        return []
    entries = []
    for line in lines[1:] if size > TAIL_BYTES else lines:  # 途中で切れた先頭行は捨てる
        try:
            entries.append(json.loads(line))
        except ValueError:
            pass
    return entries


def is_prompt(entry):
    """tool_result ではない、人が送ったユーザー発言か。"""
    content = (entry.get("message") or {}).get("content")
    if isinstance(content, str):
        return True
    return not any(isinstance(c, dict) and c.get("type") == "tool_result" for c in content or [])


def assistant_text_since(entries, stop_at):
    """末尾から遡り、stop_at(entry) が真になる user エントリまでの assistant テキストを返す。"""
    parts = []
    for d in reversed(entries):
        if d.get("type") == "user" and stop_at(d):
            break
        content = (d.get("message") or {}).get("content")
        if d.get("type") == "assistant" and isinstance(content, list):
            for c in reversed(content):
                if isinstance(c, dict) and c.get("type") == "text":
                    parts.append(c.get("text", ""))
    return "\n".join(reversed(parts))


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


def is_english(text, min_words):
    t = strip_non_prose(text)
    ja = len(re.findall(JA_CHAR, t))
    prose_words = sum(len(m.group(0).split()) for m in PROSE_RUN.finditer(t))
    if prose_words < min_words:
        return False
    # 日本語の文なら、英単語 1 語あたり日本語文字が数文字はある
    return ja < prose_words * JA_PER_WORD


def check_stop(data):
    if data.get("stop_hook_active"):
        return None  # 書き直し後の再チェックで無限ループしないように
    text = data.get("last_assistant_message")
    if not (isinstance(text, str) and text.strip()):
        text = assistant_text_since(read_transcript_tail(data.get("transcript_path")), is_prompt)
    if not is_english(text, MIN_PROSE_WORDS["stop"]):
        return None
    return {
        "decision": "block",
        "reason": "直前の返事が英語でした。同じ内容を自然な日本語に書き直して、もう一度返事してください（コードやコマンドはそのままでOK）。",
    }


def check_pretool(data):
    # 直前のツール結果（またはユーザー発言）以降に書いたテキスト = このツール呼び出しの前置き
    entries = read_transcript_tail(data.get("transcript_path"))
    text = assistant_text_since(entries, lambda d: True)
    if not is_english(text, MIN_PROSE_WORDS["pretool"]):
        return None
    return {
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": (
                "ツール実行前の途中経過メッセージが英語でした。この実行はまだ行っていません。"
                "同じ内容を日本語で書き直してから、同じツールをもう一度呼んでください。"
                "このあとの途中経過も最後の返事も、すべて日本語で書いてください。"
            ),
        }
    }


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "stop"
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return
    if not isinstance(data, dict):
        return
    out = check_pretool(data) if mode == "pretool" else check_stop(data)
    if out:
        print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass  # フックの不具合で作業を止めない
