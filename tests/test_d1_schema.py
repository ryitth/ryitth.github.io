from pathlib import Path
import sqlite3
import unittest


ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "database" / "schema_v1_draft.sql"


class D1SchemaSmokeTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        self.add_player("player-1")

    def tearDown(self):
        self.db.close()

    def add_player(self, player_id):
        self.db.execute(
            "INSERT INTO players (player_id, created_at, updated_at) VALUES (?, ?, ?)",
            (player_id, 1, 1),
        )
        self.db.execute(
            "INSERT INTO wallets (player_id, updated_at) VALUES (?, ?)",
            (player_id, 1),
        )
        self.db.execute(
            "INSERT INTO player_profiles (player_id, display_name, zombie_name, updated_at) "
            "VALUES (?, ?, ?, ?)",
            (player_id, "Racer", "BOBBY", 1),
        )
        self.db.execute(
            "INSERT INTO player_progress (player_id, updated_at) VALUES (?, ?)",
            (player_id, 1),
        )

    def add_operation(self, operation_id, player_id="player-1"):
        self.db.execute(
            "INSERT INTO operations "
            "(operation_id, player_id, operation_type, request_hash, status, created_at) "
            "VALUES (?, ?, ?, ?, 'completed', ?)",
            (operation_id, player_id, "test", "hash-" + operation_id, 2),
        )

    def add_ledger_entry(self, ledger_id, operation_id, delta, currency="gold", player_id="player-1"):
        self.db.execute(
            "INSERT INTO wallet_ledger "
            "(ledger_id, operation_id, entry_index, player_id, currency, delta, reason, created_at) "
            "VALUES (?, ?, 0, ?, ?, ?, 'test', 3)",
            (ledger_id, operation_id, player_id, currency, delta),
        )

    def wallet(self, column="gold_balance"):
        row = self.db.execute(
            "SELECT " + column + " FROM wallets WHERE player_id = ?",
            ("player-1",),
        ).fetchone()
        return row[0]

    def test_schema_creates_all_core_tables(self):
        names = {
            row[0]
            for row in self.db.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            )
        }
        self.assertTrue(
            {"players", "identities", "player_profiles", "wallets", "wallet_ledger",
             "operations", "matches", "bets", "match_settlements", "payments", "achievement_definitions", "player_achievement_progress",
             "player_achievements", "trophy_definitions", "player_trophies"}.issubset(names)
        )
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_ledger_updates_wallet_balance(self):
        self.add_operation("credit-1")
        self.add_ledger_entry("ledger-1", "credit-1", 500)
        self.add_operation("debit-1")
        self.add_ledger_entry("ledger-2", "debit-1", -150)
        self.assertEqual(self.wallet(), 350)

    def test_negative_balance_is_rejected_without_changing_wallet(self):
        self.add_operation("credit-2")
        self.add_ledger_entry("ledger-3", "credit-2", 40)
        self.add_operation("overspend")
        with self.assertRaises(sqlite3.IntegrityError):
            self.add_ledger_entry("ledger-4", "overspend", -41)
        self.assertEqual(self.wallet(), 40)

    def test_wallet_ledger_is_immutable(self):
        self.add_operation("credit-3")
        self.add_ledger_entry("ledger-5", "credit-3", 10)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE wallet_ledger SET delta = 999 WHERE ledger_id = 'ledger-5'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM wallet_ledger WHERE ledger_id = 'ledger-5'")
        self.assertEqual(self.wallet(), 10)

    def test_provider_migration_preserves_existing_identity_and_link_code_rows(self):
        db = sqlite3.connect(":memory:")
        db.execute("PRAGMA foreign_keys = ON")
        initial_schema = ROOT / "backend" / "migrations" / "0001_initial_schema.sql"
        expand_providers = ROOT / "backend" / "migrations" / "0002_expand_identity_providers.sql"
        try:
            db.executescript(initial_schema.read_text(encoding="utf-8"))
            db.execute(
                "INSERT INTO players (player_id, created_at, updated_at) VALUES (?, ?, ?)",
                ("migration-player", 1, 1),
            )
            db.execute(
                "INSERT INTO identities "
                "(identity_id, player_id, provider, provider_subject, linked_at) "
                "VALUES ('legacy-identity', 'migration-player', 'firebase', 'legacy-uid', 2)"
            )
            db.execute(
                "INSERT INTO identity_link_codes "
                "(token_hash, player_id, target_provider, created_at, expires_at) "
                "VALUES ('legacy-code-hash', 'migration-player', 'telegram', 3, 100)"
            )

            db.executescript(expand_providers.read_text(encoding="utf-8"))

            identity = db.execute(
                "SELECT identity_id, player_id, provider, provider_subject, linked_at "
                "FROM identities WHERE identity_id = 'legacy-identity'"
            ).fetchone()
            self.assertEqual(
                identity,
                ("legacy-identity", "migration-player", "firebase", "legacy-uid", 2),
            )
            link_code = db.execute(
                "SELECT token_hash, player_id, target_provider, created_at, expires_at "
                "FROM identity_link_codes WHERE token_hash = 'legacy-code-hash'"
            ).fetchone()
            self.assertEqual(
                link_code,
                ("legacy-code-hash", "migration-player", "telegram", 3, 100),
            )

            db.execute(
                "INSERT INTO identities "
                "(identity_id, player_id, provider, provider_subject, linked_at) "
                "VALUES ('future-identity', 'migration-player', 'steam', 'steam-user', 4)"
            )
        finally:
            db.close()
    def test_identity_subject_cannot_belong_to_two_players(self):
        self.add_player("player-2")
        self.db.execute(
            "INSERT INTO identities "
            "(identity_id, player_id, provider, provider_subject, linked_at) "
            "VALUES ('identity-1', 'player-1', 'telegram', 'telegram-123', 1)"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO identities "
                "(identity_id, player_id, provider, provider_subject, linked_at) "
                "VALUES ('identity-2', 'player-2', 'telegram', 'telegram-123', 2)"
            )

    def test_second_identity_from_same_provider_is_blocked(self):
        self.db.execute(
            "INSERT INTO identities "
            "(identity_id, player_id, provider, provider_subject, linked_at) "
            "VALUES ('identity-3', 'player-1', 'firebase', 'firebase-uid-1', 1)"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO identities "
                "(identity_id, player_id, provider, provider_subject, linked_at) "
                "VALUES ('identity-4', 'player-1', 'firebase', 'firebase-uid-2', 2)"
            )

    def test_identity_providers_are_extensible_but_normalized(self):
        for index, provider in enumerate(("firebase", "telegram", "google", "apple", "steam")):
            self.db.execute(
                "INSERT INTO identities "
                "(identity_id, player_id, provider, provider_subject, linked_at) "
                "VALUES (?, 'player-1', ?, ?, 1)",
                (f"identity-provider-{index}", provider, f"subject-{provider}"),
            )

        invalid_providers = ("Google", "bad provider!", "1invalid", "x" * 33)
        for index, provider in enumerate(invalid_providers):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(
                    "INSERT INTO identities "
                    "(identity_id, player_id, provider, provider_subject, linked_at) "
                    "VALUES (?, 'player-1', ?, ?, 1)",
                    (f"identity-invalid-{index}", provider, f"invalid-subject-{index}"),
                )

    def test_identity_link_code_accepts_future_provider_slug(self):
        self.db.execute(
            "INSERT INTO identity_link_codes "
            "(token_hash, player_id, target_provider, created_at, expires_at) "
            "VALUES ('hashed-token', 'player-1', 'steam', 1, 100)"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO identity_link_codes "
                "(token_hash, player_id, target_provider, created_at, expires_at) "
                "VALUES ('invalid-token', 'player-1', 'Steam Login', 1, 100)"
            )

    def test_match_can_have_only_one_settlement(self):
        self.db.execute(
            "INSERT INTO matches "
            "(match_id, state, rules_version, seed, created_at, updated_at) "
            "VALUES ('match-1', 'finished', 'v1', 'seed-1', 1, 2)"
        )
        self.add_operation("settle-1")
        self.db.execute(
            "INSERT INTO match_settlements "
            "(match_id, operation_id, rules_version, final_result_json, result_hash, settled_at) "
            "VALUES ('match-1', 'settle-1', 'v1', '{\"winner\":\"player-1\"}', 'hash-1', 3)"
        )
        self.add_operation("settle-2")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO match_settlements "
                "(match_id, operation_id, rules_version, final_result_json, result_hash, settled_at) "
                "VALUES ('match-1', 'settle-2', 'v1', '{\"winner\":\"player-1\"}', 'hash-1', 4)"
            )

    def test_payment_event_cannot_be_processed_twice(self):
        self.db.execute(
            "INSERT INTO payment_events "
            "(payment_event_id, provider, external_event_id, payload_hash, received_at) "
            "VALUES ('event-1', 'telegram-stars', 'charge-1', 'payload-hash', 1)"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO payment_events "
                "(payment_event_id, provider, external_event_id, payload_hash, received_at) "
                "VALUES ('event-2', 'telegram-stars', 'charge-1', 'payload-hash', 2)"
            )



    def test_achievement_unlock_is_unique_and_requires_definition(self):
        self.db.execute(
            "INSERT INTO achievement_definitions "
            "(achievement_id, category, title_key, description_key, criteria_json) "
            "VALUES ('first-finish', 'first_steps', 'ach.first.title', "
            "'ach.first.description', json_object('races', 1))"
        )
        self.add_operation("achievement-award-1")
        self.db.execute(
            "INSERT INTO player_achievements "
            "(player_id, achievement_id, achieved_at, definition_version, "
            "completion_operation_id) VALUES ('player-1', 'first-finish', 10, 1, "
            "'achievement-award-1')"
        )
        self.add_operation("achievement-award-2")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO player_achievements "
                "(player_id, achievement_id, achieved_at, definition_version, "
                "completion_operation_id) VALUES ('player-1', 'first-finish', 11, 1, "
                "'achievement-award-2')"
            )

    def test_trophy_can_repeat_across_seasons_but_not_for_same_award(self):
        self.db.execute(
            "INSERT INTO trophy_definitions "
            "(trophy_id, category, rarity, title_key, description_key, criteria_json) "
            "VALUES ('season-cup', 'season', 'rare', 'trophy.season.title', "
            "'trophy.season.description', json_array(1))"
        )
        self.add_operation("trophy-award-s1")
        self.db.execute(
            "INSERT INTO player_trophies "
            "(trophy_instance_id, player_id, trophy_id, award_key, source_type, "
            "source_id, placement, award_operation_id, awarded_at) "
            "VALUES ('trophy-1', 'player-1', 'season-cup', 'season-1:championship', "
            "'season', 'season-1', 1, 'trophy-award-s1', 20)"
        )
        self.add_operation("trophy-award-s2")
        self.db.execute(
            "INSERT INTO player_trophies "
            "(trophy_instance_id, player_id, trophy_id, award_key, source_type, "
            "source_id, placement, award_operation_id, awarded_at) "
            "VALUES ('trophy-2', 'player-1', 'season-cup', 'season-2:championship', "
            "'season', 'season-2', 1, 'trophy-award-s2', 30)"
        )
        self.add_operation("trophy-award-s1-duplicate")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO player_trophies "
                "(trophy_instance_id, player_id, trophy_id, award_key, source_type, "
                "source_id, placement, award_operation_id, awarded_at) "
                "VALUES ('trophy-3', 'player-1', 'season-cup', 'season-1:championship', "
                "'season', 'season-1', 1, 'trophy-award-s1-duplicate', 31)"
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
