INSERT INTO public.staff_members (id,display_name,is_owner,active,token_hash) VALUES
('00000000-0000-4000-8000-000000000091','בעלים לדוגמה',true,true,'5e59d8db187c73414fa1fe7492a71cd1f6ccfa5e2fab9cd51024cfac41cea339'),
('00000000-0000-4000-8000-000000000092','עובד לדוגמה',false,true,'53d51fb3946040fa2af7b2869b3157c6c829bc467247f610495756de689839a9') ON CONFLICT (id) DO NOTHING;
