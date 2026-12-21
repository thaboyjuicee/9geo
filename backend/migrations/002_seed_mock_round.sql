INSERT INTO locations (name,country,region,city,latitude,longitude,difficulty,category,verification_status,notes) VALUES
('Lekki Conservation Centre','Nigeria','Lagos','Lekki',6.4419,3.5355,'easy','landmark','verified','Mock seed'),
('National Mosque Abuja','Nigeria','FCT','Abuja',9.0599,7.4897,'medium','landmark','verified','Mock seed'),
('Zuma Rock','Nigeria','Niger','Madalla',9.2088,7.2359,'easy','natural','verified','Mock seed'),
('Yankari Game Reserve','Nigeria','Bauchi','Alkaleri',9.7500,10.5000,'hard','natural','verified','Mock seed'),
('Olumo Rock','Nigeria','Ogun','Abeokuta',7.1590,3.3450,'medium','landmark','verified','Mock seed'),
('University of Ibadan','Nigeria','Oyo','Ibadan',7.4434,3.9003,'medium','education','verified','Mock seed')
ON CONFLICT DO NOTHING;

INSERT INTO location_images(location_id,provider,kind,url,attribution,license,is_primary)
SELECT id,'mock','static','/mock/location.svg','9geo demo imagery','Demo assets',true FROM locations
ON CONFLICT DO NOTHING;

INSERT INTO location_clues(location_id,level,label,text)
SELECT l.id,c.level,c.label,c.text FROM locations l
JOIN (VALUES
(1,'Country','This place is in Nigeria.'),
(2,'Region','The clue narrows to this part of Nigeria.'),
(3,'City','The nearest city is named by the location.'),
(4,'Context','This location is a distinctive Nigerian landmark or institution.')
) c(level,label,text) ON true
ON CONFLICT(location_id,level) DO NOTHING;

INSERT INTO daily_challenges(challenge_date,title,round_count,status,source)
VALUES (CURRENT_DATE,'Nigeria Field Notes',5,'published','auto')
ON CONFLICT(challenge_date) DO UPDATE SET title=EXCLUDED.title,status='published';

WITH c AS (SELECT id FROM daily_challenges WHERE challenge_date=CURRENT_DATE),
loc AS (SELECT id FROM locations ORDER BY id LIMIT 5)
INSERT INTO challenge_rounds(challenge_id,location_id,round_number)
SELECT c.id,loc.id,row_number() OVER (ORDER BY loc.id)
FROM c CROSS JOIN loc
ON CONFLICT(challenge_id,round_number) DO UPDATE SET location_id=EXCLUDED.location_id;
