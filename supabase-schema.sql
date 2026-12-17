create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  place_id text not null,
  rating smallint check (rating between 1 and 5),
  note text not null default '' check (char_length(note) <= 240),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  features text[] not null default '{}' check (
    cardinality(features) <= 11
    and features <@ array[
      'Wheelchair-accessible tables or desks',
      'Wheelchair seating with companion space',
      'Low service or check-in counter',
      'Controls within seated reach',
      'Cane or crutch holder',
      'Walker or wheelchair storage area',
      'Firm, even walking surfaces',
      'Handrails along walking routes',
      'Low or beveled thresholds',
      'Mobility-device charging outlet',
      'Wheelchair or scooter available to borrow',
      'Assistive listening',
      'Captions available',
      'ASL interpreting',
      'Braille or tactile signage',
      'Large-print materials',
      'Sensory-friendly hours',
      'Quiet or low-sensory space',
      'Audio description',
      'Service-animal relief area',
      'Mobility-device loan'
    ]
  ),
  ramp_required text check (ramp_required in ('yes', 'no', 'not_sure')),
  ramp_present text check (ramp_present in ('yes', 'no', 'not_sure')),
  disabled_parking text check (disabled_parking in ('yes', 'no', 'not_sure')),
  accessible_restroom_stalls text check (accessible_restroom_stalls in ('yes', 'no', 'not_sure')),
  elevator_required text check (elevator_required in ('yes', 'no', 'not_sure')),
  elevator_present text check (elevator_present in ('yes', 'no', 'not_sure')),
  wide_aisles text check (wide_aisles in ('yes', 'no', 'not_sure')),
  rest_areas text check (rest_areas in ('yes', 'no', 'not_sure')),
  automatic_doors text check (automatic_doors in ('yes', 'no', 'not_sure')),
  created_at timestamptz not null default now()
);

alter table public.ratings
  alter column rating drop not null;

alter table public.ratings
  add column if not exists photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3);

alter table public.ratings
  add column if not exists features text[] not null default '{}' check (
    cardinality(features) <= 11
    and features <@ array[
      'Wheelchair-accessible tables or desks',
      'Wheelchair seating with companion space',
      'Low service or check-in counter',
      'Controls within seated reach',
      'Cane or crutch holder',
      'Walker or wheelchair storage area',
      'Firm, even walking surfaces',
      'Handrails along walking routes',
      'Low or beveled thresholds',
      'Mobility-device charging outlet',
      'Wheelchair or scooter available to borrow',
      'Assistive listening',
      'Captions available',
      'ASL interpreting',
      'Braille or tactile signage',
      'Large-print materials',
      'Sensory-friendly hours',
      'Quiet or low-sensory space',
      'Audio description',
      'Service-animal relief area',
      'Mobility-device loan'
    ]
  );

-- Preserve recognized legacy tags while allowing the current mobility-focused set.
update public.ratings
set features = coalesce((
  select array_agg(feature order by position)
  from unnest(features) with ordinality as selected(feature, position)
  where feature = any(array[
    'Wheelchair-accessible tables or desks',
    'Wheelchair seating with companion space',
    'Low service or check-in counter',
    'Controls within seated reach',
    'Cane or crutch holder',
    'Walker or wheelchair storage area',
    'Firm, even walking surfaces',
    'Handrails along walking routes',
    'Low or beveled thresholds',
    'Mobility-device charging outlet',
    'Wheelchair or scooter available to borrow',
    'Assistive listening',
    'Captions available',
    'ASL interpreting',
    'Braille or tactile signage',
    'Large-print materials',
    'Sensory-friendly hours',
    'Quiet or low-sensory space',
    'Audio description',
    'Service-animal relief area',
    'Mobility-device loan'
  ])
), '{}'::text[]);

alter table public.ratings drop constraint if exists ratings_features_check;
alter table public.ratings
  add constraint ratings_features_check check (
    cardinality(features) <= 11
    and features <@ array[
      'Wheelchair-accessible tables or desks',
      'Wheelchair seating with companion space',
      'Low service or check-in counter',
      'Controls within seated reach',
      'Cane or crutch holder',
      'Walker or wheelchair storage area',
      'Firm, even walking surfaces',
      'Handrails along walking routes',
      'Low or beveled thresholds',
      'Mobility-device charging outlet',
      'Wheelchair or scooter available to borrow',
      'Assistive listening',
      'Captions available',
      'ASL interpreting',
      'Braille or tactile signage',
      'Large-print materials',
      'Sensory-friendly hours',
      'Quiet or low-sensory space',
      'Audio description',
      'Service-animal relief area',
      'Mobility-device loan'
    ]
  );

alter table public.ratings
  add column if not exists ramp_required text check (ramp_required in ('yes', 'no', 'not_sure')),
  add column if not exists ramp_present text check (ramp_present in ('yes', 'no', 'not_sure')),
  add column if not exists disabled_parking text check (disabled_parking in ('yes', 'no', 'not_sure')),
  add column if not exists accessible_restroom_stalls text check (accessible_restroom_stalls in ('yes', 'no', 'not_sure')),
  add column if not exists elevator_required text check (elevator_required in ('yes', 'no', 'not_sure')),
  add column if not exists elevator_present text check (elevator_present in ('yes', 'no', 'not_sure')),
  add column if not exists wide_aisles text check (wide_aisles in ('yes', 'no', 'not_sure')),
  add column if not exists rest_areas text check (rest_areas in ('yes', 'no', 'not_sure')),
  add column if not exists automatic_doors text check (automatic_doors in ('yes', 'no', 'not_sure'));

-- Remove legacy star-only ratings while preserving checklist submissions.
delete from public.ratings
where rating is not null
  and ramp_required is null
  and ramp_present is null
  and disabled_parking is null
  and accessible_restroom_stalls is null
  and elevator_required is null
  and elevator_present is null
  and wide_aisles is null
  and rest_areas is null
  and automatic_doors is null;

alter table public.ratings drop constraint if exists ratings_ramp_response_consistency;
alter table public.ratings
  add constraint ratings_ramp_response_consistency check (
    (ramp_required is null and ramp_present is null)
    or (ramp_required = 'yes' and ramp_present in ('yes', 'no', 'not_sure'))
    or (ramp_required in ('no', 'not_sure') and ramp_present is null)
  );

alter table public.ratings drop constraint if exists ratings_elevator_response_consistency;
alter table public.ratings
  add constraint ratings_elevator_response_consistency check (
    (elevator_required is null and elevator_present is null)
    or (elevator_required = 'yes' and elevator_present in ('yes', 'no', 'not_sure'))
    or (elevator_required in ('no', 'not_sure') and elevator_present is null)
  );

alter table public.ratings enable row level security;

grant select, insert on public.ratings to anon;

drop policy if exists "Anyone can read ratings" on public.ratings;
create policy "Anyone can read ratings"
  on public.ratings
  for select
  to anon
  using (true);

drop policy if exists "Anyone can submit valid ratings" on public.ratings;
create policy "Anyone can submit valid ratings"
  on public.ratings
  for insert
  to anon
  with check (
    rating is null
    and char_length(note) <= 240
    and length(btrim(place_id)) > 0
    and cardinality(photo_paths) <= 3
    and cardinality(features) <= 11
    and features <@ array[
      'Wheelchair-accessible tables or desks',
      'Wheelchair seating with companion space',
      'Low service or check-in counter',
      'Controls within seated reach',
      'Cane or crutch holder',
      'Walker or wheelchair storage area',
      'Firm, even walking surfaces',
      'Handrails along walking routes',
      'Low or beveled thresholds',
      'Mobility-device charging outlet',
      'Wheelchair or scooter available to borrow'
    ]
    and ramp_required in ('yes', 'no', 'not_sure')
    and (
      (ramp_required = 'yes' and ramp_present in ('yes', 'no', 'not_sure'))
      or (ramp_required in ('no', 'not_sure') and ramp_present is null)
    )
    and disabled_parking in ('yes', 'no', 'not_sure')
    and accessible_restroom_stalls in ('yes', 'no', 'not_sure')
    and elevator_required in ('yes', 'no', 'not_sure')
    and (
      (elevator_required = 'yes' and elevator_present in ('yes', 'no', 'not_sure'))
      or (elevator_required in ('no', 'not_sure') and elevator_present is null)
    )
    and wide_aisles in ('yes', 'no', 'not_sure')
    and rest_areas in ('yes', 'no', 'not_sure')
    and automatic_doors in ('yes', 'no', 'not_sure')
  );

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  type text not null check (type in (
    'Sidewalk blocked',
    'Construction or detour',
    'Curb ramp issue',
    'Elevator out of service',
    'Other access barrier'
  )),
  location text not null default 'Pinned map location' check (char_length(location) <= 100),
  note text not null default '' check (char_length(note) <= 240),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '72 hours')
);

alter table public.reports
  alter column latitude drop not null,
  alter column longitude drop not null;

alter table public.reports drop constraint if exists reports_coordinates_pair;
alter table public.reports
  add constraint reports_coordinates_pair
  check ((latitude is null) = (longitude is null));

create index if not exists reports_expires_at_idx on public.reports (expires_at);

alter table public.reports enable row level security;

grant select, insert on public.reports to anon;

drop policy if exists "Anyone can read active reports" on public.reports;
create policy "Anyone can read active reports"
  on public.reports
  for select
  to anon
  using (expires_at > now());

drop policy if exists "Anyone can submit short-lived reports" on public.reports;
create policy "Anyone can submit short-lived reports"
  on public.reports
  for insert
  to anon
  with check (
    expires_at > now()
    and expires_at <= now() + interval '72 hours'
    and char_length(btrim(location)) between 1 and 100
    and (
      (latitude is null and longitude is null)
      or (
        latitude between -90 and 90
        and longitude between -180 and 180
      )
    )
  );

create table if not exists public.place_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text not null check (char_length(btrim(address)) between 1 and 200),
  details text not null default '' check (char_length(details) <= 500),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'added', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.place_requests
  add column if not exists photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3);

alter table public.place_requests enable row level security;

grant insert on public.place_requests to anon;

drop policy if exists "Anyone can submit location requests" on public.place_requests;
create policy "Anyone can submit location requests"
  on public.place_requests
  for insert
  to anon
  with check (
    char_length(btrim(name)) between 1 and 120
    and char_length(btrim(address)) between 1 and 200
    and char_length(details) <= 500
    and cardinality(photo_paths) <= 3
    and status = 'pending'
  );

create table if not exists public.listing_issue_reports (
  id uuid primary key default gen_random_uuid(),
  business_id text not null check (char_length(btrim(business_id)) between 1 and 200),
  business_name text not null check (char_length(btrim(business_name)) between 1 and 200),
  issue_type text not null check (issue_type in (
    'Incorrect business name',
    'Incorrect address or location',
    'Business closed or moved',
    'Incorrect phone, website, or contact information',
    'Incorrect category or other details',
    'Accessibility information is incorrect',
    'Duplicate listing',
    'Other'
  )),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

alter table public.listing_issue_reports enable row level security;

grant insert on public.listing_issue_reports to anon;

drop policy if exists "Anyone can submit listing issue reports" on public.listing_issue_reports;
create policy "Anyone can submit listing issue reports"
  on public.listing_issue_reports
  for insert
  to anon
  with check (
    char_length(btrim(business_id)) between 1 and 200
    and char_length(btrim(business_name)) between 1 and 200
    and issue_type in (
      'Incorrect business name',
      'Incorrect address or location',
      'Business closed or moved',
      'Incorrect phone, website, or contact information',
      'Incorrect category or other details',
      'Accessibility information is incorrect',
      'Duplicate listing',
      'Other'
    )
    and char_length(details) <= 500
    and status = 'pending'
  );

create table if not exists public.website_feedback (
  id uuid primary key default gen_random_uuid(),
  ease_rating smallint not null check (ease_rating between 1 and 5),
  readability_rating smallint not null check (readability_rating between 1 and 5),
  task text not null check (task in (
    'Explore places',
    'Rate a business',
    'Request a location',
    'Use the community map',
    'Other'
  )),
  found_info text not null check (found_info in ('Yes', 'Partly', 'No')),
  assistive_technology text not null default '' check (assistive_technology in (
    '',
    'Screen reader',
    'Keyboard navigation',
    'Voice control',
    'Other assistive technology',
    'I did not use assistive technology',
    'Prefer not to say'
  )),
  assistive_technology_experience text not null check (assistive_technology_experience in (
    'It worked well',
    'It worked somewhat',
    'It did not work well',
    'I did not use assistive technology'
  )),
  worked_well text not null default '' check (char_length(worked_well) <= 500),
  improvements text not null default '' check (char_length(improvements) <= 500),
  desired_features text not null default '' check (char_length(desired_features) <= 500),
  created_at timestamptz not null default now()
);

alter table public.website_feedback
  add column if not exists readability_rating smallint
    check (readability_rating between 1 and 5),
  add column if not exists assistive_technology_experience text
    check (assistive_technology_experience in (
      'It worked well',
      'It worked somewhat',
      'It did not work well',
      'I did not use assistive technology'
    )),
  add column if not exists desired_features text not null default ''
    check (char_length(desired_features) <= 500);

alter table public.website_feedback enable row level security;

grant insert on public.website_feedback to anon;

drop policy if exists "Anyone can submit website feedback" on public.website_feedback;
create policy "Anyone can submit website feedback"
  on public.website_feedback
  for insert
  to anon
  with check (
    ease_rating between 1 and 5
    and readability_rating between 1 and 5
    and task in (
      'Explore places',
      'Rate a business',
      'Request a location',
      'Use the community map',
      'Other'
    )
    and found_info in ('Yes', 'Partly', 'No')
    and assistive_technology in (
      '',
      'Screen reader',
      'Keyboard navigation',
      'Voice control',
      'Other assistive technology',
      'I did not use assistive technology',
      'Prefer not to say'
    )
    and assistive_technology_experience in (
      'It worked well',
      'It worked somewhat',
      'It did not work well',
      'I did not use assistive technology'
    )
    and char_length(worked_well) <= 500
    and char_length(improvements) <= 500
    and char_length(desired_features) <= 500
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-photos',
  'community-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can upload community photos" on storage.objects;
create policy "Anyone can upload community photos"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'community-photos'
    and name ~ '^(ratings|requests)/[0-9a-f-]{36}\.(jpg|png|webp)$'
  );
