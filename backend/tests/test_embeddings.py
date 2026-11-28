"""Runs the real ONNX + tokenizer pipeline against a tiny model built on the fly."""

import json

import numpy as np
import pytest

onnx = pytest.importorskip("onnx")
pytest.importorskip("onnxruntime")
pytest.importorskip("tokenizers")

from onnx import TensorProto, helper  # noqa: E402

from backend.app.services.embeddings import Embedder  # noqa: E402

VOCAB = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "deposit", "rent", "notice", "lease", "the", "is"]


def build_model(directory, dim=8):
    rng = np.random.default_rng(0)
    table = rng.normal(size=(len(VOCAB), dim)).astype(np.float32)
    graph = helper.make_graph(
        [helper.make_node("Gather", ["table", "input_ids"], ["last_hidden_state"])],
        "tiny",
        [
            helper.make_tensor_value_info("input_ids", TensorProto.INT64, ["b", "t"]),
            helper.make_tensor_value_info("attention_mask", TensorProto.INT64, ["b", "t"]),
            helper.make_tensor_value_info("token_type_ids", TensorProto.INT64, ["b", "t"]),
        ],
        [helper.make_tensor_value_info("last_hidden_state", TensorProto.FLOAT, ["b", "t", dim])],
        initializer=[helper.make_tensor("table", TensorProto.FLOAT, table.shape, table.flatten())],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)])
    model.ir_version = 8
    onnx.save(model, directory / "model.onnx")

    tokenizer = {
        "version": "1.0",
        "truncation": None,
        "padding": None,
        "added_tokens": [],
        "normalizer": {"type": "BertNormalizer", "clean_text": True, "handle_chinese_chars": True, "strip_accents": None, "lowercase": True},
        "pre_tokenizer": {"type": "BertPreTokenizer"},
        "post_processor": {
            "type": "TemplateProcessing",
            "single": [{"SpecialToken": {"id": "[CLS]", "type_id": 0}}, {"Sequence": {"id": "A", "type_id": 0}}, {"SpecialToken": {"id": "[SEP]", "type_id": 0}}],
            "pair": [{"Sequence": {"id": "A", "type_id": 0}}, {"Sequence": {"id": "B", "type_id": 1}}],
            "special_tokens": {"[CLS]": {"id": "[CLS]", "ids": [2], "tokens": ["[CLS]"]}, "[SEP]": {"id": "[SEP]", "ids": [3], "tokens": ["[SEP]"]}},
        },
        "decoder": None,
        "model": {"type": "WordPiece", "unk_token": "[UNK]", "continuing_subword_prefix": "##", "max_input_chars_per_word": 100, "vocab": {w: i for i, w in enumerate(VOCAB)}},
    }
    (directory / "tokenizer.json").write_text(json.dumps(tokenizer))
    return table


def test_embedder_batches_pads_and_normalises(tmp_path):
    table = build_model(tmp_path)
    embedder = Embedder(tmp_path)

    vectors = embedder.embed(["The deposit is rent", "notice", "lease"] * 15, batch_size=8)

    assert vectors.shape == (45, 8)
    assert vectors.dtype == np.float32
    assert np.allclose(np.linalg.norm(vectors, axis=1), 1.0, atol=1e-5)
    # The tiny model returns token embeddings; Findwise pools the [CLS] position.
    cls = table[2] / np.linalg.norm(table[2])
    assert np.allclose(vectors[0], cls, atol=1e-5)


def test_query_embedding_is_a_single_vector(tmp_path):
    build_model(tmp_path)
    assert Embedder(tmp_path).embed_query("deposit").shape == (8,)
