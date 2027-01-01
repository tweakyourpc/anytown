CREATE TABLE rules (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL CHECK (trim(subject) <> ''),
  kind TEXT NOT NULL CHECK (kind IN ('range','amount','never','always')),
  setting TEXT NOT NULL CHECK (setting IN (
  'live_oak','laurel_oak','bald_cypress','other_hardwood','palm','pine',
  'park_square','house_street','historic_main_street','shop_street',
  'wetland','open_country','beach_sand','dune','prototype'
  )),
  factor REAL NOT NULL CHECK (factor >= 0),
  reason TEXT NOT NULL CHECK (trim(reason) <> ''),
  source TEXT NOT NULL CHECK (source = 'owner' OR source LIKE 'https://_%' OR source LIKE 'http://_%'),
  basis TEXT NOT NULL CHECK (basis IN ('measured','source','guess','owner')),
  firm INTEGER NOT NULL CHECK (firm IN (0,1)),
  UNIQUE (subject, setting),
  CHECK (kind <> 'never' OR factor = 0),
  CHECK (kind <> 'always' OR factor = 1)
) STRICT;

-- Host weights multiply the share for the place.
INSERT INTO rules VALUES
('live', 'spanish_moss', 'amount', 'live_oak', 1, 'Live oaks carry heavy moss.', 'owner', 'owner', 1),
('laurel', 'spanish_moss', 'amount', 'laurel_oak', 1, 'Laurel oaks carry heavy moss.', 'owner', 'owner', 1),
('cypress', 'spanish_moss', 'amount', 'bald_cypress', 1, 'Bald cypress carries heavy moss.', 'owner', 'owner', 1),
('light', 'spanish_moss', 'amount', 'other_hardwood', 0.2, 'Other hardwoods carry a little moss.', 'owner', 'guess', 0),
('palms', 'spanish_moss', 'never', 'palm', 0, 'Keep palms free of moss.', 'owner', 'owner', 1),
('pines', 'spanish_moss', 'never', 'pine', 0, 'Keep pines free of moss.', 'owner', 'owner', 1);

-- Share of heavy hosts in range that carry moss.
INSERT INTO rules VALUES
('park', 'spanish_moss', 'amount', 'park_square', 0.8, 'Parks and squares keep their moss.', 'owner', 'guess', 0),
('houses', 'spanish_moss', 'amount', 'house_street', 0.8, 'Moss hangs over streets of houses.', 'owner', 'guess', 0),
('main', 'spanish_moss', 'amount', 'historic_main_street', 0.8, 'Old Main Street keeps its moss.', 'owner', 'guess', 0),
('shops', 'spanish_moss', 'amount', 'shop_street', 0.1, 'Crews trim most moss around modern shops and offices.', 'owner', 'guess', 0),
('marsh', 'spanish_moss', 'amount', 'wetland', 0.8, 'Moss thrives in wetlands.', 'owner', 'guess', 0),
('country', 'spanish_moss', 'amount', 'open_country', 0.8, 'Trees in open country keep their moss.', 'owner', 'guess', 0),
('shore', 'spanish_moss', 'never', 'beach_sand', 0, 'Beach sand stays free of moss.', 'owner', 'owner', 1),
('ridge', 'spanish_moss', 'never', 'dune', 0, 'Dunes stay free of moss.', 'owner', 'owner', 1);

INSERT INTO rules VALUES
('beach', 'tree', 'never', 'beach_sand', 0, 'Keep trees off beach sand.', 'owner', 'owner', 1),
('dunes', 'tree', 'never', 'dune', 0, 'Leave dune sand to sea oats and dune grass.', 'owner', 'owner', 1),
('stage', 'stage_label', 'always', 'prototype', 1, 'Every prototype or first version in the game must display a visible sign naming its stage.', 'owner', 'owner', 1);
