CREATE TABLE IF NOT EXISTS propellants (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE,
  propellant_class VARCHAR(100) NOT NULL,
  platform VARCHAR(100) NOT NULL,
  source_note TEXT
);

CREATE TABLE IF NOT EXISTS propellant_components (
  id SERIAL PRIMARY KEY,
  propellant_id INTEGER NOT NULL REFERENCES propellants(id) ON DELETE CASCADE,
  component_name VARCHAR(200) NOT NULL,
  role VARCHAR(100) NOT NULL,
  mass_fraction DOUBLE PRECISION NOT NULL,
  particle_size_um DOUBLE PRECISION
);

CREATE TABLE IF NOT EXISTS regression_laws (
  id SERIAL PRIMARY KEY,
  propellant_id INTEGER NOT NULL UNIQUE REFERENCES propellants(id) ON DELETE CASCADE,
  law_form VARCHAR(50) NOT NULL DEFAULT 'r=a*p^n',
  a DOUBLE PRECISION NOT NULL,
  n DOUBLE PRECISION NOT NULL,
  pressure_min_mpa DOUBLE PRECISION,
  pressure_max_mpa DOUBLE PRECISION,
  reference TEXT
);
