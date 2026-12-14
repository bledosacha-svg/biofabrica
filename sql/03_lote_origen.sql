-- Siembra ligada al vivero: cada punto del mapa guarda de qué lote de vivero salió la planta.
-- Columna de texto con el id del lote (por ejemplo L1733...). Vacía = sin lote de origen registrado.
alter table public.puntos add column if not exists lote_origen text not null default '';
