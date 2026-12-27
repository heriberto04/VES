"""Fast, offline checks for the skill's settings and bundled-voice installer."""
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import install_bundled_voice as bundled  # noqa: E402
import local_settings  # noqa: E402


class VoiceUrlTests(unittest.TestCase):
    def test_default_is_loopback(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(local_settings.voice_url(), 'http://127.0.0.1:3900')

    def test_localhost_allowed(self):
        with mock.patch.dict(os.environ, {'VES_VOICESTUDIO_URL': 'http://localhost:3900/'}):
            self.assertEqual(local_settings.voice_url(), 'http://localhost:3900')

    def test_remote_rejected(self):
        with mock.patch.dict(os.environ, {'VES_VOICESTUDIO_URL': 'https://example.com'}):
            with self.assertRaises(ValueError):
                local_settings.voice_url()

    def test_credentials_and_paths_rejected(self):
        for url in ('http://user:pass@127.0.0.1:3900', 'http://127.0.0.1:3900/api'):
            with mock.patch.dict(os.environ, {'VES_VOICESTUDIO_URL': url}):
                with self.assertRaises(ValueError):
                    local_settings.voice_url()


class BundledVoiceTests(unittest.TestCase):
    def test_reference_assets_exist(self):
        self.assertTrue(bundled.REFERENCE_AUDIO.is_file())
        self.assertGreater(bundled.REFERENCE_AUDIO.stat().st_size, 100_000)
        self.assertTrue(bundled.REFERENCE_TEXT.read_text(encoding='utf-8').strip())

    def test_find_profile_matches_name_and_language(self):
        profiles = [
            {'id': '1', 'name': 'El Narrador - Ingles', 'language': 'Spanish'},
            {'id': '2', 'name': 'El Narrador - Ingles', 'language': 'English'},
        ]
        found = bundled.find_profile(profiles, 'El Narrador - Ingles')
        self.assertEqual(found['id'], '2')
        self.assertIsNone(bundled.find_profile(profiles, 'Missing'))

    def test_multipart_body_contains_fields_and_audio(self):
        body, content_type = bundled.build_multipart(
            {'name': 'El Narrador - Ingles', 'language': 'English', 'kind': 'clone'},
            'ref_audio',
            bundled.REFERENCE_AUDIO,
        )
        self.assertTrue(content_type.startswith('multipart/form-data; boundary='))
        self.assertIn(b'name="kind"', body)
        self.assertIn(b'clone', body)
        self.assertIn(b'filename="el-narrador-ingles.wav"', body)
        self.assertIn(b'RIFF', body[:2000] + body[-2000:] or body)


class SkillPackageTests(unittest.TestCase):
    def test_skill_name_matches_folder(self):
        text = (SKILL / 'SKILL.md').read_text(encoding='utf-8')
        self.assertTrue(text.startswith('---\n'))
        self.assertIn('\nname: viral-explainer-studio\n', text)

    def test_no_bom_in_text_files(self):
        suffixes = {'.md', '.py', '.js', '.mjs', '.json', '.html', '.css', '.txt'}
        offenders = [
            str(p.relative_to(ROOT))
            for p in ROOT.rglob('*')
            if p.is_file() and '.git' not in p.parts and p.suffix in suffixes
            and p.read_bytes().startswith(b'\xef\xbb\xbf')
        ]
        self.assertEqual(offenders, [])


class StyleContractTests(unittest.TestCase):
    """Every style-kit contract example must validate and be authorable."""

    def setUp(self):
        sys.path.insert(0, str(SKILL / 'scripts'))

    def test_module_fingerprint_is_independent_of_checkout_line_endings(self):
        from lemo_styles import module_sha

        module = mock.Mock(spec=Path)
        module.read_bytes.return_value = b'const value = 1;\n'
        expected = module_sha(module)
        module.read_bytes.return_value = b'const value = 1;\r\n'
        self.assertEqual(module_sha(module), expected)
        module.read_bytes.return_value = b'const value = 2;\r\n'
        self.assertNotEqual(module_sha(module), expected)

    def test_contract_examples_validate(self):
        from lemo_contracts import STYLE_CONTRACTS
        from lemo_direction import validate_model
        self.assertGreaterEqual(len(STYLE_CONTRACTS), 11)
        for style, contract in STYLE_CONTRACTS.items():
            validate_model(style, {**contract['example'], 'style': style})

    def test_contract_styles_have_adapters_and_authoring(self):
        import lemo_styles
        from lemo_contracts import STYLE_CONTRACTS
        for style in STYLE_CONTRACTS:
            row, source, fingerprint = lemo_styles.adapter(style)
            self.assertIn(row['status'], ('Limited', 'Ready'))
            self.assertTrue(source.is_file())
            self.assertIn(style, lemo_styles.SCENE_AUTHORING_STYLES)
            self.assertIn(style, lemo_styles.DASHBOARD_AUTHORING)

    def test_priority_coverage_has_no_missing_adapters(self):
        import lemo_styles
        report = lemo_styles.coverage(priority=True)
        self.assertEqual(report['counts'].get('Available', 0), 0)
        self.assertEqual(report['counts'].get('Needs validation', 0), 0)

    def test_invalid_element_rejected(self):
        from lemo_direction import validate_model
        bad = {'style': 'lemo:risograph', 'note': 'x',
               'elements': [{'kind': 'spaceship', 'at': [50, 50], 'size': 30, 'tone': 'main'}]}
        with self.assertRaises(ValueError):
            validate_model('lemo:risograph', bad)


if __name__ == "__main__":
    unittest.main()
