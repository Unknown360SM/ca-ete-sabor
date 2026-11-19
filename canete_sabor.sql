-- =========================================================================
-- PROYECTO: CAÑETE SABOR - GUÍA GASTRONÓMICA REGIONAL
-- CURSO: Fundamentos de Base de Datos (IV Ciclo)
-- MOTOR: PostgreSQL (Supabase)
-- CONTENIDO: Creación de tablas, restricciones, datos de prueba,
--            consultas (JOIN / GROUP BY), vista e índices.
-- =========================================================================

-- =========================================================================
-- 1. CREACIÓN DE TABLAS Y RESTRICCIONES (PK, FK, UNIQUE, CHECK, NOT NULL)
-- =========================================================================

CREATE TABLE public.distrito (
  id_distrito bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  nombre character varying(80) NOT NULL UNIQUE,
  CONSTRAINT distrito_pkey PRIMARY KEY (id_distrito)
);

CREATE TABLE public.restaurante (
  id_restaurante bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_distrito bigint NOT NULL,
  nombre character varying(120) NOT NULL,
  direccion character varying(180),
  telefono character varying(20),
  CONSTRAINT restaurante_pkey PRIMARY KEY (id_restaurante),
  CONSTRAINT fk_distrito FOREIGN KEY (id_distrito) REFERENCES public.distrito(id_distrito)
);

CREATE TABLE public.categoria_plato (
  id_categoria bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  nombre character varying(80) NOT NULL UNIQUE,
  CONSTRAINT categoria_plato_pkey PRIMARY KEY (id_categoria)
);

CREATE TABLE public.plato (
  id_plato bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_categoria bigint NOT NULL,
  nombre character varying(120) NOT NULL,
  descripcion text,
  precio_referencial numeric(8,2) CHECK (precio_referencial > 0),
  imagen_url text,
  CONSTRAINT plato_pkey PRIMARY KEY (id_plato),
  CONSTRAINT fk_categoria_plato FOREIGN KEY (id_categoria) REFERENCES public.categoria_plato(id_categoria)
);

CREATE TABLE public.ingrediente (
  id_ingrediente bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  nombre character varying(100) NOT NULL UNIQUE,
  descripcion text,
  CONSTRAINT ingrediente_pkey PRIMARY KEY (id_ingrediente)
);

CREATE TABLE public.plato_ingrediente (
  id_plato bigint NOT NULL,
  id_ingrediente bigint NOT NULL,
  cantidad_referencial character varying(50) NOT NULL,
  CONSTRAINT plato_ingrediente_pkey PRIMARY KEY (id_plato, id_ingrediente),
  CONSTRAINT fk_plato FOREIGN KEY (id_plato) REFERENCES public.plato(id_plato) ON DELETE CASCADE,
  CONSTRAINT fk_ingrediente FOREIGN KEY (id_ingrediente) REFERENCES public.ingrediente(id_ingrediente) ON DELETE CASCADE
);

CREATE TABLE public.turista (
  id_turista bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  nombres character varying(100) NOT NULL,
  correo character varying(120) NOT NULL UNIQUE,
  CONSTRAINT turista_pkey PRIMARY KEY (id_turista)
);

CREATE TABLE public.valoracion (
  id_valoracion bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_turista bigint NOT NULL,
  id_restaurante bigint NOT NULL,
  puntuacion smallint NOT NULL CHECK (puntuacion >= 1 AND puntuacion <= 5),
  comentario text NOT NULL,
  fecha_valoracion date DEFAULT CURRENT_DATE NOT NULL,
  CONSTRAINT valoracion_pkey PRIMARY KEY (id_valoracion),
  CONSTRAINT fk_turista FOREIGN KEY (id_turista) REFERENCES public.turista(id_turista),
  CONSTRAINT fk_restaurante FOREIGN KEY (id_restaurante) REFERENCES public.restaurante(id_restaurante)
);

-- =========================================================================
-- 2. PERMISOS DE ACCESO (DESACTIVAR RLS PARA CONEXIÓN DIRECTA EN SUPABASE)
-- =========================================================================

ALTER TABLE public.distrito DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurante DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.categoria_plato DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.plato DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingrediente DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.plato_ingrediente DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.turista DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.valoracion DISABLE ROW LEVEL SECURITY;

-- =========================================================================
-- 3. INSERCIÓN DE DATOS DE PRUEBA
-- =========================================================================

-- Distritos de Cañete
INSERT INTO public.distrito (nombre) VALUES
('San Vicente de Cañete'),
('Imperial'),
('Lunahuaná'),
('Cerro Azul'),
('Pacarán');

-- Categorías de Platos
INSERT INTO public.categoria_plato (nombre) VALUES
('Platos de Fondo'),
('Pescados y Mariscos'),
('Entradas'),
('Postres y Bebidas');

-- Platos Típicos (con URL de imagen)
INSERT INTO public.plato (id_categoria, nombre, descripcion, precio_referencial, imagen_url) VALUES
(1, 'Sopa Seca con Carapulcra', 'El dúo emblemático de Cañete: fideos aderezados con albahaca y achiote acompañados de papa seca guisada con cerdo.', 28.00, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjYZaFD0w30lvBv9bQ5qgLmi0Q_tFHnaOG5RbNMK93n_YnZYsIjxgwi4g&s=10'),
(2, 'Chupe de Camarones', 'Sopa cremosa tradicional del valle preparada con camarones frescos del río Cañete, leche, queso y huacatay.', 38.00, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTck0eyrmShsFJGd84iH8Y1_VTcVXd-66boXiGNmhOK2g&s'),
(2, 'Cebiche de Pescado del Puerto', 'Pesca fresca del día marinada en limón, ají limo, cebolla roja y camote glaseado.', 32.00, 'https://iperu.pe/assets/images/2019/10/ceviche-de-pescado_1500x1000.webp'),
(3, 'Tamal Cañetano', 'Masa suave de maíz molido rellena de cerdo, aceituna y huevo, envuelta en hoja de plátano.', 8.50, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQH1SB-9xherZTtASgYNZnIGaglXuZan-ojRg1jGKEWyw5L5i5HCj8AwIo&s=10'),
(4, 'Frejol Colado', 'Postre tradicional dulce a base de frejol negro, chancaca, clavo de olor, canela y ajonjolí tostado.', 10.00, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTgtqB7UC4G1AbfXJ2E63H2M1Mq_Jl5V0IVzbVbiM5IT87F_W9kx-1vr1M&s=10');

-- Ingredientes
INSERT INTO public.ingrediente (nombre, descripcion) VALUES
('Papa seca tostada', 'Base tradicional de la carapulcra.'),
('Albahaca fresca', 'Aporta el aroma y color característico a la sopa seca.'),
('Camarones de río', 'Extraídos del río Cañete en temporada permitida.'),
('Carne de cerdo', 'Corte con hueso o panceta para mayor sabor.'),
('Ají panca', 'Ají rojo seco molido para el aderezo base.'),
('Leche evaporada', 'Da la textura cremosa al chupe.');

-- Relación Plato - Ingrediente (N:M)
INSERT INTO public.plato_ingrediente (id_plato, id_ingrediente, cantidad_referencial) VALUES
(1, 1, '250 g'),
(1, 2, '1 atado'),
(1, 4, '300 g'),
(1, 5, '3 cucharadas'),
(2, 3, '400 g'),
(2, 6, '1/2 taza');

-- Restaurantes
INSERT INTO public.restaurante (id_distrito, nombre, direccion, telefono) VALUES
(1, 'El Piloto', 'Panamericana Sur Km 144, San Vicente', '01-581-2040'),
(3, 'La Confianza', 'Av. Grau 315, Lunahuaná', '987-654-321'),
(4, 'Puerto Azul', 'Malecón José Olaya 120, Cerro Azul', '945-123-789'),
(2, 'Sazón Imperial', 'Jr. 28 de Julio 450, Imperial', '912-345-678');

-- Turistas
INSERT INTO public.turista (nombres, correo) VALUES
('Carlos Mendoza', 'carlos.mendoza@ejemplo.com'),
('Lucía Quispe', 'lucia.quispe@ejemplo.com');

-- Valoraciones
INSERT INTO public.valoracion (id_turista, id_restaurante, puntuacion, comentario) VALUES
(1, 1, 5, 'La mejor sopa seca con carapulcra que he probado en la zona. Atención muy rápida.'),
(2, 2, 4, 'Excelente chupe de camarones y muy buena vista al valle.');

-- =========================================================================
-- 4. CONSULTAS SQL (JOIN Y GROUP BY)
-- =========================================================================

-- 4.1 Consulta SELECT con JOIN (plato + categoria_plato)
SELECT 
    p.id_plato,
    p.nombre AS plato,
    c.nombre AS categoria,
    p.precio_referencial
FROM public.plato p
INNER JOIN public.categoria_plato c ON p.id_categoria = c.id_categoria
ORDER BY p.precio_referencial DESC;

-- 4.2 Consulta de resumen con GROUP BY, COUNT y AVG
SELECT 
    r.nombre AS restaurante,
    d.nombre AS distrito,
    COUNT(v.id_valoracion) AS total_valoraciones,
    ROUND(AVG(v.puntuacion), 2) AS promedio_puntuacion
FROM public.restaurante r
INNER JOIN public.distrito d ON r.id_distrito = d.id_distrito
LEFT JOIN public.valoracion v ON r.id_restaurante = v.id_restaurante
GROUP BY r.nombre, d.nombre
ORDER BY promedio_puntuacion DESC NULLS LAST;

-- =========================================================================
-- 5. CREACIÓN DE VISTA (CREATE VIEW)
-- =========================================================================

CREATE OR REPLACE VIEW public.vw_resumen_restaurantes AS
SELECT 
    r.id_restaurante,
    r.nombre AS restaurante,
    d.nombre AS distrito,
    r.direccion,
    COUNT(v.id_valoracion) AS cantidad_resenas,
    COALESCE(ROUND(AVG(v.puntuacion), 1), 0) AS calificacion_promedio
FROM public.restaurante r
INNER JOIN public.distrito d ON r.id_distrito = d.id_distrito
LEFT JOIN public.valoracion v ON r.id_restaurante = v.id_restaurante
GROUP BY r.id_restaurante, r.nombre, d.nombre, r.direccion;

-- Consulta de verificación de la vista
SELECT * FROM public.vw_resumen_restaurantes;

-- =========================================================================
-- 6. CREACIÓN DE ÍNDICES (CREATE INDEX)
-- =========================================================================

CREATE INDEX IF NOT EXISTS idx_plato_nombre ON public.plato (nombre);
CREATE INDEX IF NOT EXISTS idx_restaurante_distrito ON public.restaurante (id_distrito);
