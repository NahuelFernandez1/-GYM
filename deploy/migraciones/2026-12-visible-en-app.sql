-- Mostrar el plan en la app del alumno sin depender del mail.
--
-- Antes la app solo mostraba los planes ENVIADOS por mail. Ahora cada plan tiene su propio
-- "visible en la app": el profe lo prende o lo apaga desde la ficha del alumno, y mandar el
-- mail tambien lo prende. Los que ya estaban ENVIADOS quedan visibles, asi nadie pierde su plan.
--
-- Segura de correr dos veces (IF NOT EXISTS; el UPDATE solo vuelve a prender los ENVIADOS).
BEGIN;

ALTER TABLE planificaciones
  ADD COLUMN IF NOT EXISTS visible_en_app boolean NOT NULL DEFAULT false;

UPDATE planificaciones SET visible_en_app = true
 WHERE estado = 'ENVIADA' AND visible_en_app = false;

COMMIT;
