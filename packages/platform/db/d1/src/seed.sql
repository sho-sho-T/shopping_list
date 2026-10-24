DELETE FROM purchase_records;
DELETE FROM list_items;
DELETE FROM products;
DELETE FROM room_members;
DELETE FROM rooms;
DELETE FROM users_app;

-- ローカル開発 / e2e 用: 同じルームに2人のメンバー
INSERT INTO rooms (id, name, created_at) VALUES
  ('01954a8f-0000-7000-8000-0000000000a1', 'ローカルの家', '2026-02-28T00:00:00.000Z');

INSERT INTO users_app (id, sub, email, name, version, created_at, updated_at) VALUES
  ('01954a8f-0000-7000-8000-000000000001', NULL, 'local@example.com', 'ローカル太郎', 1, '2026-02-28T00:00:00.000Z', '2026-02-28T00:00:00.000Z'),
  ('01954a8f-0000-7000-8000-000000000002', NULL, 'partner@example.com', 'ローカル花子', 1, '2026-02-28T00:00:00.000Z', '2026-02-28T00:00:00.000Z');

INSERT INTO room_members (room_id, user_id, joined_at) VALUES
  ('01954a8f-0000-7000-8000-0000000000a1', '01954a8f-0000-7000-8000-000000000001', '2026-02-28T00:00:00.000Z'),
  ('01954a8f-0000-7000-8000-0000000000a1', '01954a8f-0000-7000-8000-000000000002', '2026-02-28T00:00:00.000Z');
