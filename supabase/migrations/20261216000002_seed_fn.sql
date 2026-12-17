-- One-time starter streams for the signed-in user. Safe to call twice: skips names that already exist.
create function seed_my_streams() returns int
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  insert into streams (name, type)
  select v.name, v.type::stream_type
  from (values
    ('RigDynamics','app'), ('CoatDynamics','app'), ('Business in a Box','app'), ('Mute Point','app'),
    ('IronTorque Ops','app'), ('WA Council Portal Hub','app'), ('Krystal''s Flower Creations','app'),
    ('RoofDynamics','app'), ('Sustained Assets Solutions','app'), ('HomeHub','app'), ('Mind Flow','app'),
    ('Field Ops','app'),
    ('Secret Pocket Co. (Etsy + Printify)','shop'),
    ('AusGreek Coatings','service'),
    ('Gigs: property maintenance','service'), ('Gigs: auto repair','service'),
    ('Gigs: startup consulting','service'), ('Gigs: systems efficiency','service'),
    ('General goods trading','trading'),
    ('Home maintenance','home'), ('Life admin','home')
  ) as v(name, type)
  where not exists (select 1 from streams s where s.user_id = auth.uid() and s.name = v.name);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function seed_my_streams() from public, anon;
grant execute on function seed_my_streams() to authenticated;
