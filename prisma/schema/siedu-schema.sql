--
-- PostgreSQL database dump
--

\restrict feQKQnlgBOIA3z5fhYemvOBkruZ8jgfA0avYfaviiNoYtdRX1dvNALnfsIkneIK

-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.6 (Debian 18.6-3)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at := pg_catalog.now();
  END IF;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: anak; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.anak (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    jenjang_terakhir text,
    nama text NOT NULL,
    nomor_telepon text,
    orang_tua_id integer NOT NULL,
    tanggal_lahir date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tingkat text,
    email text,
    CONSTRAINT anak_dob_not_future_661a6c61 CHECK ((tanggal_lahir <= CURRENT_DATE)),
    CONSTRAINT anak_email_len_8c6ae839 CHECK (((email IS NULL) OR (length(email) <= 255))),
    CONSTRAINT anak_jenjang_terakhir_check_7895310b CHECK ((jenjang_terakhir = ANY (ARRAY['TK'::text, 'SD'::text, 'SMP'::text, 'SMA'::text]))),
    CONSTRAINT anak_nama_len_0ee8313e CHECK ((length(nama) <= 100)),
    CONSTRAINT anak_phone_len_a4b2d801 CHECK (((nomor_telepon IS NULL) OR (length(nomor_telepon) <= 20))),
    CONSTRAINT anak_tingkat_len_a4c764b9 CHECK (((tingkat IS NULL) OR (length(tingkat) <= 30)))
);


--
-- Name: anak_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.anak_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: anak_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.anak_id_seq OWNED BY public.anak.id;


--
-- Name: audit_perubahan; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_perubahan (
    aksi text NOT NULL,
    aktor_id integer NOT NULL,
    alasan text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    entitas text NOT NULL,
    entitas_id integer NOT NULL,
    id integer NOT NULL,
    sebelum jsonb,
    sesudah jsonb
);


--
-- Name: audit_perubahan_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_perubahan_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_perubahan_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_perubahan_id_seq OWNED BY public.audit_perubahan.id;


--
-- Name: hasil_penilaian; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hasil_penilaian (
    catatan text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    nilai numeric,
    pendaftaran_id integer NOT NULL,
    penilaian_id integer NOT NULL,
    status_hasil text DEFAULT 'belum_dinilai'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT hasil_catatan_len_b5e712d8 CHECK (((catatan IS NULL) OR (length(catatan) <= 1000))),
    CONSTRAINT hasil_penilaian_non_negatif_4a34f6d6 CHECK (((nilai IS NULL) OR (nilai >= (0)::numeric))),
    CONSTRAINT hasil_penilaian_status_hasil_check_989d6ff8 CHECK ((status_hasil = ANY (ARRAY['belum_dinilai'::text, 'dinilai'::text, 'tidak_ikut'::text])))
);


--
-- Name: hasil_penilaian_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hasil_penilaian_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hasil_penilaian_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.hasil_penilaian_id_seq OWNED BY public.hasil_penilaian.id;


--
-- Name: jadwal_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jadwal_item (
    hari text NOT NULL,
    id integer NOT NULL,
    jam_mulai time without time zone NOT NULL,
    jam_selesai time without time zone NOT NULL,
    kelas_id integer NOT NULL,
    tempat text,
    CONSTRAINT jadwal_item_hari_check_666350e4 CHECK ((hari = ANY (ARRAY['Senin'::text, 'Selasa'::text, 'Rabu'::text, 'Kamis'::text, 'Jumat'::text, 'Sabtu'::text, 'Minggu'::text]))),
    CONSTRAINT jadwal_item_jam_range_20bc40a8 CHECK ((jam_mulai < jam_selesai)),
    CONSTRAINT jadwal_tempat_len_09599b24 CHECK (((tempat IS NULL) OR (length(tempat) <= 150)))
);


--
-- Name: jadwal_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.jadwal_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: jadwal_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.jadwal_item_id_seq OWNED BY public.jadwal_item.id;


--
-- Name: kelas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.kelas (
    biaya_dp numeric,
    biaya_periode numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    guru_id integer NOT NULL,
    id integer NOT NULL,
    kuota_maksimum integer NOT NULL,
    kuota_minimum integer NOT NULL,
    kuota_terisi integer DEFAULT 0 NOT NULL,
    periode_id integer NOT NULL,
    status text DEFAULT 'aktif'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tenor_maksimum integer,
    jenjang text NOT NULL,
    tingkat text,
    nama text NOT NULL,
    mapel text NOT NULL,
    lokasi_nama text,
    lokasi_alamat text,
    target_pembelajaran text,
    fasilitas text,
    ketentuan text,
    CONSTRAINT kelas_biaya_pos_0b501547 CHECK ((biaya_periode > (0)::numeric)),
    CONSTRAINT kelas_dp_range_66d1fb8a CHECK (((biaya_dp IS NULL) OR ((biaya_dp > (0)::numeric) AND (biaya_dp < biaya_periode)))),
    CONSTRAINT kelas_fasilitas_len_add2a641 CHECK (((fasilitas IS NULL) OR (length(fasilitas) <= 6000))),
    CONSTRAINT kelas_jenjang_check_2be2c303 CHECK ((jenjang = ANY (ARRAY['TK'::text, 'SD'::text, 'SMP'::text, 'SMA'::text]))),
    CONSTRAINT kelas_ketentuan_len_5aac7b78 CHECK (((ketentuan IS NULL) OR (length(ketentuan) <= 6000))),
    CONSTRAINT kelas_kuota_range_84ebdb76 CHECK ((kuota_minimum <= kuota_maksimum)),
    CONSTRAINT kelas_kuota_terisi_e8fa8168 CHECK ((kuota_terisi <= kuota_maksimum)),
    CONSTRAINT kelas_lokasi_alamat_len_a3cedfa6 CHECK (((lokasi_alamat IS NULL) OR (length(lokasi_alamat) <= 500))),
    CONSTRAINT kelas_lokasi_nama_len_83559d42 CHECK (((lokasi_nama IS NULL) OR (length(lokasi_nama) <= 120))),
    CONSTRAINT kelas_mapel_len_d9120fb6 CHECK ((length(mapel) <= 100)),
    CONSTRAINT kelas_nama_len_96c4b68a CHECK ((length(nama) <= 120)),
    CONSTRAINT kelas_status_check_744c4bc7 CHECK ((status = ANY (ARRAY['aktif'::text, 'dibatalkan'::text]))),
    CONSTRAINT kelas_target_len_3aa9839b CHECK (((target_pembelajaran IS NULL) OR (length(target_pembelajaran) <= 4000))),
    CONSTRAINT kelas_tenor_butuh_dp_f6c5d8b3 CHECK (((biaya_dp IS NULL) = (tenor_maksimum IS NULL))),
    CONSTRAINT kelas_tenor_min_1d9cd717 CHECK (((tenor_maksimum IS NULL) OR (tenor_maksimum >= 2))),
    CONSTRAINT kelas_tingkat_len_a4c764b9 CHECK (((tingkat IS NULL) OR (length(tingkat) <= 30)))
);


--
-- Name: kelas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.kelas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: kelas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.kelas_id_seq OWNED BY public.kelas.id;


--
-- Name: pembayaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pembayaran (
    cicilan_ke integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dibayar_pada timestamp with time zone,
    id integer NOT NULL,
    jatuh_tempo date,
    jumlah numeric NOT NULL,
    pendaftaran_id integer NOT NULL,
    referensi_gateway text,
    status text DEFAULT 'pending'::text NOT NULL,
    tipe text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pembayaran_cicilan_ke_pos_83bf84c6 CHECK (((cicilan_ke IS NULL) OR (cicilan_ke >= 1))),
    CONSTRAINT pembayaran_jumlah_pos_21936a5f CHECK ((jumlah > (0)::numeric)),
    CONSTRAINT pembayaran_status_check_0ac11c8a CHECK ((status = ANY (ARRAY['pending'::text, 'berhasil'::text, 'gagal'::text]))),
    CONSTRAINT pembayaran_tipe_check_5c17d7cc CHECK ((tipe = ANY (ARRAY['dp'::text, 'cicilan'::text, 'lunas'::text]))),
    CONSTRAINT pembayaran_tipe_cicilan_konsisten_778d0ac4 CHECK (((tipe = 'cicilan'::text) = (cicilan_ke IS NOT NULL)))
);


--
-- Name: pembayaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pembayaran_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pembayaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pembayaran_id_seq OWNED BY public.pembayaran.id;


--
-- Name: pendaftaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pendaftaran (
    anak_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    jenjang_saat_daftar text NOT NULL,
    kelas_id integer NOT NULL,
    metode_bayar text NOT NULL,
    status text DEFAULT 'menunggu_pembayaran'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    tenor_bulan integer,
    catatan_rapor text,
    rapor_diterbitkan_pada timestamp with time zone,
    CONSTRAINT pendaftaran_catatan_rapor_len_9723b88f CHECK (((catatan_rapor IS NULL) OR (length(catatan_rapor) <= 2000))),
    CONSTRAINT pendaftaran_jenjang_saat_daftar_check_b576a932 CHECK ((jenjang_saat_daftar = ANY (ARRAY['TK'::text, 'SD'::text, 'SMP'::text, 'SMA'::text]))),
    CONSTRAINT pendaftaran_metode_bayar_check_a290e8ad CHECK ((metode_bayar = ANY (ARRAY['lunas'::text, 'dp_cicilan'::text]))),
    CONSTRAINT pendaftaran_status_check_6f165100 CHECK ((status = ANY (ARRAY['menunggu_pembayaran'::text, 'terdaftar'::text, 'tertunggak'::text, 'dibatalkan'::text]))),
    CONSTRAINT pendaftaran_tenor_konsisten_6ab66e2a CHECK ((((metode_bayar = 'dp_cicilan'::text) AND (tenor_bulan IS NOT NULL) AND (tenor_bulan >= 2)) OR ((metode_bayar = 'lunas'::text) AND (tenor_bulan IS NULL))))
);


--
-- Name: pendaftaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pendaftaran_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pendaftaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pendaftaran_id_seq OWNED BY public.pendaftaran.id;


--
-- Name: pengajuan_koreksi; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pengajuan_koreksi (
    alasan text NOT NULL,
    catatan_admin text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    data_sebelum text,
    data_usulan text NOT NULL,
    diproses_oleh integer,
    entitas text NOT NULL,
    entitas_id integer NOT NULL,
    guru_id integer NOT NULL,
    id integer NOT NULL,
    status text DEFAULT 'menunggu'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT koreksi_alasan_len_8757e4db CHECK ((length(alasan) <= 1000)),
    CONSTRAINT koreksi_catatan_admin_len_9365c655 CHECK (((catatan_admin IS NULL) OR (length(catatan_admin) <= 1000))),
    CONSTRAINT koreksi_data_usulan_len_ed0dcb7f CHECK ((length(data_usulan) <= 1000)),
    CONSTRAINT pengajuan_koreksi_status_check_64629cf3 CHECK ((status = ANY (ARRAY['menunggu'::text, 'disetujui'::text, 'ditolak'::text])))
);


--
-- Name: pengajuan_koreksi_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pengajuan_koreksi_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pengajuan_koreksi_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pengajuan_koreksi_id_seq OWNED BY public.pengajuan_koreksi.id;


--
-- Name: penilaian; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.penilaian (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dibuat_oleh integer NOT NULL,
    diterbitkan_pada timestamp with time zone,
    draf boolean DEFAULT true NOT NULL,
    id integer NOT NULL,
    kelas_id integer NOT NULL,
    nama text NOT NULL,
    nilai_maksimum numeric DEFAULT '100'::numeric NOT NULL,
    tanggal date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sesi_id integer,
    catatan text,
    CONSTRAINT penilaian_catatan_len_b5e712d8 CHECK (((catatan IS NULL) OR (length(catatan) <= 1000))),
    CONSTRAINT penilaian_maksimum_positif_fba317bb CHECK ((nilai_maksimum > (0)::numeric)),
    CONSTRAINT penilaian_nama_len_0ee8313e CHECK ((length(nama) <= 100))
);


--
-- Name: penilaian_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.penilaian_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: penilaian_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.penilaian_id_seq OWNED BY public.penilaian.id;


--
-- Name: periode_pendaftaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.periode_pendaftaran (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    nama text NOT NULL,
    status text DEFAULT 'dibuka'::text NOT NULL,
    tanggal_mulai date NOT NULL,
    tanggal_selesai date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT periode_nama_len_0ee8313e CHECK ((length(nama) <= 100)),
    CONSTRAINT periode_pendaftaran_status_check_d92f18ce CHECK ((status = ANY (ARRAY['dibuka'::text, 'ditutup'::text, 'selesai'::text]))),
    CONSTRAINT periode_range_2aedd500 CHECK ((tanggal_mulai < tanggal_selesai))
);


--
-- Name: periode_pendaftaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.periode_pendaftaran_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: periode_pendaftaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.periode_pendaftaran_id_seq OWNED BY public.periode_pendaftaran.id;


--
-- Name: pesan_kontak; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pesan_kontak (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    email text NOT NULL,
    id integer NOT NULL,
    jenjang text,
    nama text NOT NULL,
    pesan text NOT NULL,
    sekolah text,
    status text DEFAULT 'baru'::text NOT NULL,
    subjek text NOT NULL,
    telepon text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pesan_kontak_email_len_39c7c506 CHECK ((length(email) <= 255)),
    CONSTRAINT pesan_kontak_jenjang_check_2be2c303 CHECK ((jenjang = ANY (ARRAY['TK'::text, 'SD'::text, 'SMP'::text, 'SMA'::text]))),
    CONSTRAINT pesan_kontak_nama_len_0ee8313e CHECK ((length(nama) <= 100)),
    CONSTRAINT pesan_kontak_pesan_len_1792af89 CHECK ((length(pesan) <= 2000)),
    CONSTRAINT pesan_kontak_sekolah_len_b7fbae64 CHECK (((sekolah IS NULL) OR (length(sekolah) <= 150))),
    CONSTRAINT pesan_kontak_status_check_7600466d CHECK ((status = ANY (ARRAY['baru'::text, 'diproses'::text, 'selesai'::text]))),
    CONSTRAINT pesan_kontak_telepon_len_800d816a CHECK ((length(telepon) <= 20))
);


--
-- Name: pesan_kontak_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pesan_kontak_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pesan_kontak_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pesan_kontak_id_seq OWNED BY public.pesan_kontak.id;


--
-- Name: presensi; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.presensi (
    catatan text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dicatat_oleh integer NOT NULL,
    id integer NOT NULL,
    pendaftaran_id integer NOT NULL,
    status text NOT NULL,
    tanggal_pertemuan date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sesi_pertemuan_id integer NOT NULL,
    CONSTRAINT presensi_catatan_len_e2069307 CHECK (((catatan IS NULL) OR (length(catatan) <= 255))),
    CONSTRAINT presensi_status_check_a1129453 CHECK ((status = ANY (ARRAY['hadir'::text, 'izin'::text, 'sakit'::text, 'alpa'::text])))
);


--
-- Name: presensi_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.presensi_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: presensi_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.presensi_id_seq OWNED BY public.presensi.id;


--
-- Name: rate_limit_hits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limit_hits (
    key text NOT NULL,
    count integer NOT NULL,
    expires_at timestamp with time zone NOT NULL
);


--
-- Name: sesi_pertemuan; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sesi_pertemuan (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dibatalkan_alasan text,
    id integer NOT NULL,
    jadwal_item_id integer NOT NULL,
    jam_mulai time without time zone NOT NULL,
    jam_selesai time without time zone NOT NULL,
    status_sesi text DEFAULT 'terjadwal'::text NOT NULL,
    tanggal_pertemuan date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    catatan_materi text,
    catatan_pr text,
    catatan_draf boolean DEFAULT true NOT NULL,
    catatan_diterbitkan_pada timestamp with time zone,
    tempat text,
    CONSTRAINT sesi_jam_range_20bc40a8 CHECK ((jam_mulai < jam_selesai)),
    CONSTRAINT sesi_materi_len_5b9aa432 CHECK (((catatan_materi IS NULL) OR (length(catatan_materi) <= 2000))),
    CONSTRAINT sesi_pertemuan_status_sesi_check_55d1b5cb CHECK ((status_sesi = ANY (ARRAY['terjadwal'::text, 'selesai'::text, 'dibatalkan'::text]))),
    CONSTRAINT sesi_pr_len_1ba5d569 CHECK (((catatan_pr IS NULL) OR (length(catatan_pr) <= 1000))),
    CONSTRAINT sesi_tempat_len_09599b24 CHECK (((tempat IS NULL) OR (length(tempat) <= 150)))
);


--
-- Name: sesi_pertemuan_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sesi_pertemuan_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sesi_pertemuan_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sesi_pertemuan_id_seq OWNED BY public.sesi_pertemuan.id;


--
-- Name: status_pembelajaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.status_pembelajaran (
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    dibuat_oleh integer NOT NULL,
    diterbitkan_pada timestamp with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    kadaluarsa_pada timestamp with time zone NOT NULL,
    kelas_id integer NOT NULL,
    konten_teks text NOT NULL,
    media_urls jsonb,
    status text DEFAULT 'aktif'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT status_konten_len_a07c9d6d CHECK ((length(konten_teks) <= 1000)),
    CONSTRAINT status_pembelajaran_status_check_1d7b8e43 CHECK ((status = ANY (ARRAY['aktif'::text, 'diarsipkan'::text, 'ditarik_admin'::text, 'dihapus_guru'::text])))
);


--
-- Name: status_pembelajaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.status_pembelajaran_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: status_pembelajaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.status_pembelajaran_id_seq OWNED BY public.status_pembelajaran.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    alamat text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    email text NOT NULL,
    id integer NOT NULL,
    name text NOT NULL,
    nomor_telepon text NOT NULL,
    password text NOT NULL,
    privasi_disetujui_at timestamp with time zone,
    role text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    wali_disetujui_at timestamp with time zone,
    google_sub text,
    reset_token_hash text,
    reset_token_expires_at timestamp with time zone,
    email_verified_at timestamp with time zone,
    email_verification_token_hash text,
    email_verification_expires_at timestamp with time zone,
    token_version integer DEFAULT 0 NOT NULL,
    CONSTRAINT user_alamat_len_4f61cabf CHECK (((alamat IS NULL) OR (length(alamat) <= 500))),
    CONSTRAINT user_email_len_39c7c506 CHECK ((length(email) <= 255)),
    CONSTRAINT user_name_len_f9c2ce5f CHECK ((length(name) <= 100)),
    CONSTRAINT user_phone_len_c479dc80 CHECK ((length(nomor_telepon) <= 20)),
    CONSTRAINT users_role_check_5bd793df CHECK ((role = ANY (ARRAY['admin'::text, 'guru'::text, 'orang_tua'::text])))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: anak id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anak ALTER COLUMN id SET DEFAULT nextval('public.anak_id_seq'::regclass);


--
-- Name: audit_perubahan id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_perubahan ALTER COLUMN id SET DEFAULT nextval('public.audit_perubahan_id_seq'::regclass);


--
-- Name: hasil_penilaian id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hasil_penilaian ALTER COLUMN id SET DEFAULT nextval('public.hasil_penilaian_id_seq'::regclass);


--
-- Name: jadwal_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jadwal_item ALTER COLUMN id SET DEFAULT nextval('public.jadwal_item_id_seq'::regclass);


--
-- Name: kelas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas ALTER COLUMN id SET DEFAULT nextval('public.kelas_id_seq'::regclass);


--
-- Name: pembayaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pembayaran ALTER COLUMN id SET DEFAULT nextval('public.pembayaran_id_seq'::regclass);


--
-- Name: pendaftaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pendaftaran ALTER COLUMN id SET DEFAULT nextval('public.pendaftaran_id_seq'::regclass);


--
-- Name: pengajuan_koreksi id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pengajuan_koreksi ALTER COLUMN id SET DEFAULT nextval('public.pengajuan_koreksi_id_seq'::regclass);


--
-- Name: penilaian id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.penilaian ALTER COLUMN id SET DEFAULT nextval('public.penilaian_id_seq'::regclass);


--
-- Name: periode_pendaftaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periode_pendaftaran ALTER COLUMN id SET DEFAULT nextval('public.periode_pendaftaran_id_seq'::regclass);


--
-- Name: pesan_kontak id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pesan_kontak ALTER COLUMN id SET DEFAULT nextval('public.pesan_kontak_id_seq'::regclass);


--
-- Name: presensi id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi ALTER COLUMN id SET DEFAULT nextval('public.presensi_id_seq'::regclass);


--
-- Name: sesi_pertemuan id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesi_pertemuan ALTER COLUMN id SET DEFAULT nextval('public.sesi_pertemuan_id_seq'::regclass);


--
-- Name: status_pembelajaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.status_pembelajaran ALTER COLUMN id SET DEFAULT nextval('public.status_pembelajaran_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: anak anak_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anak
    ADD CONSTRAINT anak_pkey PRIMARY KEY (id);


--
-- Name: audit_perubahan audit_perubahan_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_perubahan
    ADD CONSTRAINT audit_perubahan_pkey PRIMARY KEY (id);


--
-- Name: hasil_penilaian hasil_penilaian_penilaian_id_pendaftaran_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hasil_penilaian
    ADD CONSTRAINT hasil_penilaian_penilaian_id_pendaftaran_id_key UNIQUE (penilaian_id, pendaftaran_id);


--
-- Name: hasil_penilaian hasil_penilaian_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hasil_penilaian
    ADD CONSTRAINT hasil_penilaian_pkey PRIMARY KEY (id);


--
-- Name: jadwal_item jadwal_item_kelas_id_hari_jam_mulai_jam_selesai_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jadwal_item
    ADD CONSTRAINT jadwal_item_kelas_id_hari_jam_mulai_jam_selesai_key UNIQUE (kelas_id, hari, jam_mulai, jam_selesai);


--
-- Name: jadwal_item jadwal_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jadwal_item
    ADD CONSTRAINT jadwal_item_pkey PRIMARY KEY (id);


--
-- Name: kelas kelas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas
    ADD CONSTRAINT kelas_pkey PRIMARY KEY (id);


--
-- Name: pembayaran pembayaran_pendaftaran_id_cicilan_ke_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pembayaran
    ADD CONSTRAINT pembayaran_pendaftaran_id_cicilan_ke_key UNIQUE (pendaftaran_id, cicilan_ke);


--
-- Name: pembayaran pembayaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pembayaran
    ADD CONSTRAINT pembayaran_pkey PRIMARY KEY (id);


--
-- Name: pembayaran pembayaran_referensi_gateway_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pembayaran
    ADD CONSTRAINT pembayaran_referensi_gateway_key UNIQUE (referensi_gateway);


--
-- Name: pendaftaran pendaftaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pendaftaran
    ADD CONSTRAINT pendaftaran_pkey PRIMARY KEY (id);


--
-- Name: pengajuan_koreksi pengajuan_koreksi_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pengajuan_koreksi
    ADD CONSTRAINT pengajuan_koreksi_pkey PRIMARY KEY (id);


--
-- Name: penilaian penilaian_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.penilaian
    ADD CONSTRAINT penilaian_pkey PRIMARY KEY (id);


--
-- Name: periode_pendaftaran periode_pendaftaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periode_pendaftaran
    ADD CONSTRAINT periode_pendaftaran_pkey PRIMARY KEY (id);


--
-- Name: pesan_kontak pesan_kontak_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pesan_kontak
    ADD CONSTRAINT pesan_kontak_pkey PRIMARY KEY (id);


--
-- Name: presensi presensi_pendaftaran_id_sesi_pertemuan_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi
    ADD CONSTRAINT presensi_pendaftaran_id_sesi_pertemuan_id_key UNIQUE (pendaftaran_id, sesi_pertemuan_id);


--
-- Name: presensi presensi_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi
    ADD CONSTRAINT presensi_pkey PRIMARY KEY (id);


--
-- Name: rate_limit_hits rate_limit_hits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limit_hits
    ADD CONSTRAINT rate_limit_hits_pkey PRIMARY KEY (key);


--
-- Name: sesi_pertemuan sesi_pertemuan_jadwal_item_id_tanggal_pertemuan_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesi_pertemuan
    ADD CONSTRAINT sesi_pertemuan_jadwal_item_id_tanggal_pertemuan_key UNIQUE (jadwal_item_id, tanggal_pertemuan);


--
-- Name: sesi_pertemuan sesi_pertemuan_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesi_pertemuan
    ADD CONSTRAINT sesi_pertemuan_pkey PRIMARY KEY (id);


--
-- Name: status_pembelajaran status_pembelajaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.status_pembelajaran
    ADD CONSTRAINT status_pembelajaran_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_email_verification_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_verification_token_hash_key UNIQUE (email_verification_token_hash);


--
-- Name: users users_google_sub_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_google_sub_key UNIQUE (google_sub);


--
-- Name: users users_nomor_telepon_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_nomor_telepon_key UNIQUE (nomor_telepon);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_reset_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_reset_token_hash_key UNIQUE (reset_token_hash);


--
-- Name: anak_orang_tua_id_idx_1bcc29b8; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX anak_orang_tua_id_idx_1bcc29b8 ON public.anak USING btree (orang_tua_id);


--
-- Name: anak_tanggal_lahir_idx_7a61a1ac; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX anak_tanggal_lahir_idx_7a61a1ac ON public.anak USING btree (tanggal_lahir);


--
-- Name: audit_perubahan_aktor_id_idx_09d2e67e; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_perubahan_aktor_id_idx_09d2e67e ON public.audit_perubahan USING btree (aktor_id);


--
-- Name: audit_perubahan_entitas_entitas_id_idx_e0afe73f; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_perubahan_entitas_entitas_id_idx_e0afe73f ON public.audit_perubahan USING btree (entitas, entitas_id);


--
-- Name: hasil_penilaian_pendaftaran_id_idx_0bda22e6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX hasil_penilaian_pendaftaran_id_idx_0bda22e6 ON public.hasil_penilaian USING btree (pendaftaran_id);


--
-- Name: hasil_penilaian_penilaian_id_idx_f5bdb1b3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX hasil_penilaian_penilaian_id_idx_f5bdb1b3 ON public.hasil_penilaian USING btree (penilaian_id);


--
-- Name: jadwal_item_hari_idx_23689cb2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jadwal_item_hari_idx_23689cb2 ON public.jadwal_item USING btree (hari);


--
-- Name: jadwal_item_kelas_id_idx_933496b6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jadwal_item_kelas_id_idx_933496b6 ON public.jadwal_item USING btree (kelas_id);


--
-- Name: kelas_guru_id_idx_502a0782; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_guru_id_idx_502a0782 ON public.kelas USING btree (guru_id);


--
-- Name: kelas_jenjang_idx_e9e99a39; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_jenjang_idx_e9e99a39 ON public.kelas USING btree (jenjang);


--
-- Name: kelas_mapel_idx_39bfe6d2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_mapel_idx_39bfe6d2 ON public.kelas USING btree (mapel);


--
-- Name: kelas_periode_id_idx_37f33a53; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_periode_id_idx_37f33a53 ON public.kelas USING btree (periode_id);


--
-- Name: kelas_periode_id_status_idx_0b961910; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_periode_id_status_idx_0b961910 ON public.kelas USING btree (periode_id, status);


--
-- Name: kelas_tingkat_idx_b687b73a; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_tingkat_idx_b687b73a ON public.kelas USING btree (tingkat);


--
-- Name: pembayaran_cron_tunggakan_f89b2577; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pembayaran_cron_tunggakan_f89b2577 ON public.pembayaran USING btree (jatuh_tempo) WHERE (status = 'pending'::text);


--
-- Name: pembayaran_dp_lunas_unik_ee66e35c; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX pembayaran_dp_lunas_unik_ee66e35c ON public.pembayaran USING btree (pendaftaran_id) WHERE (cicilan_ke IS NULL);


--
-- Name: pembayaran_pendaftaran_id_status_idx_7652c132; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pembayaran_pendaftaran_id_status_idx_7652c132 ON public.pembayaran USING btree (pendaftaran_id, status);


--
-- Name: pendaftaran_aktif_unique_ace3b486; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX pendaftaran_aktif_unique_ace3b486 ON public.pendaftaran USING btree (anak_id, kelas_id) WHERE (status <> 'dibatalkan'::text);


--
-- Name: pendaftaran_anak_id_idx_3569f103; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pendaftaran_anak_id_idx_3569f103 ON public.pendaftaran USING btree (anak_id);


--
-- Name: pendaftaran_cron_timeout_c6400a54; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pendaftaran_cron_timeout_c6400a54 ON public.pendaftaran USING btree (created_at) WHERE (status = 'menunggu_pembayaran'::text);


--
-- Name: pendaftaran_kelas_id_idx_933496b6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pendaftaran_kelas_id_idx_933496b6 ON public.pendaftaran USING btree (kelas_id);


--
-- Name: pengajuan_koreksi_diproses_oleh_idx_c7a6c546; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pengajuan_koreksi_diproses_oleh_idx_c7a6c546 ON public.pengajuan_koreksi USING btree (diproses_oleh);


--
-- Name: pengajuan_koreksi_guru_id_idx_502a0782; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pengajuan_koreksi_guru_id_idx_502a0782 ON public.pengajuan_koreksi USING btree (guru_id);


--
-- Name: pengajuan_koreksi_status_idx_e98638ab; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pengajuan_koreksi_status_idx_e98638ab ON public.pengajuan_koreksi USING btree (status);


--
-- Name: penilaian_dibuat_oleh_idx_3489b1c4; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX penilaian_dibuat_oleh_idx_3489b1c4 ON public.penilaian USING btree (dibuat_oleh);


--
-- Name: penilaian_kelas_id_idx_933496b6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX penilaian_kelas_id_idx_933496b6 ON public.penilaian USING btree (kelas_id);


--
-- Name: penilaian_sesi_id_idx_9e4d5c99; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX penilaian_sesi_id_idx_9e4d5c99 ON public.penilaian USING btree (sesi_id);


--
-- Name: penilaian_tanggal_idx_9e863ca6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX penilaian_tanggal_idx_9e863ca6 ON public.penilaian USING btree (tanggal);


--
-- Name: periode_pendaftaran_status_idx_e98638ab; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX periode_pendaftaran_status_idx_e98638ab ON public.periode_pendaftaran USING btree (status);


--
-- Name: pesan_kontak_created_at_idx_225d8c0f; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pesan_kontak_created_at_idx_225d8c0f ON public.pesan_kontak USING btree (created_at);


--
-- Name: pesan_kontak_status_idx_e98638ab; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pesan_kontak_status_idx_e98638ab ON public.pesan_kontak USING btree (status);


--
-- Name: presensi_dicatat_oleh_idx_c21fd364; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX presensi_dicatat_oleh_idx_c21fd364 ON public.presensi USING btree (dicatat_oleh);


--
-- Name: presensi_pendaftaran_id_idx_0bda22e6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX presensi_pendaftaran_id_idx_0bda22e6 ON public.presensi USING btree (pendaftaran_id);


--
-- Name: presensi_sesi_pertemuan_id_idx_aa4a3c80; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX presensi_sesi_pertemuan_id_idx_aa4a3c80 ON public.presensi USING btree (sesi_pertemuan_id);


--
-- Name: rate_limit_hits_expires_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rate_limit_hits_expires_idx ON public.rate_limit_hits USING btree (expires_at);


--
-- Name: sesi_pertemuan_jadwal_item_id_idx_0812e48c; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sesi_pertemuan_jadwal_item_id_idx_0812e48c ON public.sesi_pertemuan USING btree (jadwal_item_id);


--
-- Name: sesi_pertemuan_tanggal_pertemuan_idx_13aea590; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sesi_pertemuan_tanggal_pertemuan_idx_13aea590 ON public.sesi_pertemuan USING btree (tanggal_pertemuan);


--
-- Name: status_pembelajaran_dibuat_oleh_idx_3489b1c4; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX status_pembelajaran_dibuat_oleh_idx_3489b1c4 ON public.status_pembelajaran USING btree (dibuat_oleh);


--
-- Name: status_pembelajaran_diterbitkan_pada_idx_3532551f; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX status_pembelajaran_diterbitkan_pada_idx_3532551f ON public.status_pembelajaran USING btree (diterbitkan_pada);


--
-- Name: status_pembelajaran_kelas_id_idx_933496b6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX status_pembelajaran_kelas_id_idx_933496b6 ON public.status_pembelajaran USING btree (kelas_id);


--
-- Name: status_pembelajaran_status_idx_e98638ab; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX status_pembelajaran_status_idx_e98638ab ON public.status_pembelajaran USING btree (status);


--
-- Name: users_email_lower_f84d49fd; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_lower_f84d49fd ON public.users USING btree (lower(email));


--
-- Name: anak anak_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER anak_set_updated_at BEFORE UPDATE ON public.anak FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: hasil_penilaian hasil_penilaian_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER hasil_penilaian_set_updated_at BEFORE UPDATE ON public.hasil_penilaian FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: kelas kelas_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER kelas_set_updated_at BEFORE UPDATE ON public.kelas FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: pembayaran pembayaran_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pembayaran_set_updated_at BEFORE UPDATE ON public.pembayaran FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: pendaftaran pendaftaran_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pendaftaran_set_updated_at BEFORE UPDATE ON public.pendaftaran FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: pengajuan_koreksi pengajuan_koreksi_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pengajuan_koreksi_set_updated_at BEFORE UPDATE ON public.pengajuan_koreksi FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: penilaian penilaian_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER penilaian_set_updated_at BEFORE UPDATE ON public.penilaian FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: periode_pendaftaran periode_pendaftaran_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER periode_pendaftaran_set_updated_at BEFORE UPDATE ON public.periode_pendaftaran FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: pesan_kontak pesan_kontak_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pesan_kontak_set_updated_at BEFORE UPDATE ON public.pesan_kontak FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: presensi presensi_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER presensi_set_updated_at BEFORE UPDATE ON public.presensi FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: sesi_pertemuan sesi_pertemuan_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sesi_pertemuan_set_updated_at BEFORE UPDATE ON public.sesi_pertemuan FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: status_pembelajaran status_pembelajaran_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER status_pembelajaran_set_updated_at BEFORE UPDATE ON public.status_pembelajaran FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: users users_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: anak anak_orang_tua_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anak
    ADD CONSTRAINT anak_orang_tua_id_fkey FOREIGN KEY (orang_tua_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: audit_perubahan audit_perubahan_aktor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_perubahan
    ADD CONSTRAINT audit_perubahan_aktor_id_fkey FOREIGN KEY (aktor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: hasil_penilaian hasil_penilaian_pendaftaran_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hasil_penilaian
    ADD CONSTRAINT hasil_penilaian_pendaftaran_id_fkey FOREIGN KEY (pendaftaran_id) REFERENCES public.pendaftaran(id) ON DELETE CASCADE;


--
-- Name: hasil_penilaian hasil_penilaian_penilaian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hasil_penilaian
    ADD CONSTRAINT hasil_penilaian_penilaian_id_fkey FOREIGN KEY (penilaian_id) REFERENCES public.penilaian(id) ON DELETE CASCADE;


--
-- Name: jadwal_item jadwal_item_kelas_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jadwal_item
    ADD CONSTRAINT jadwal_item_kelas_id_fkey FOREIGN KEY (kelas_id) REFERENCES public.kelas(id) ON DELETE CASCADE;


--
-- Name: kelas kelas_guru_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas
    ADD CONSTRAINT kelas_guru_id_fkey FOREIGN KEY (guru_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: kelas kelas_periode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas
    ADD CONSTRAINT kelas_periode_id_fkey FOREIGN KEY (periode_id) REFERENCES public.periode_pendaftaran(id) ON DELETE RESTRICT;


--
-- Name: pembayaran pembayaran_pendaftaran_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pembayaran
    ADD CONSTRAINT pembayaran_pendaftaran_id_fkey FOREIGN KEY (pendaftaran_id) REFERENCES public.pendaftaran(id) ON DELETE RESTRICT;


--
-- Name: pendaftaran pendaftaran_anak_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pendaftaran
    ADD CONSTRAINT pendaftaran_anak_id_fkey FOREIGN KEY (anak_id) REFERENCES public.anak(id) ON DELETE RESTRICT;


--
-- Name: pendaftaran pendaftaran_kelas_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pendaftaran
    ADD CONSTRAINT pendaftaran_kelas_id_fkey FOREIGN KEY (kelas_id) REFERENCES public.kelas(id) ON DELETE RESTRICT;


--
-- Name: pengajuan_koreksi pengajuan_koreksi_diproses_oleh_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pengajuan_koreksi
    ADD CONSTRAINT pengajuan_koreksi_diproses_oleh_fkey FOREIGN KEY (diproses_oleh) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: pengajuan_koreksi pengajuan_koreksi_guru_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pengajuan_koreksi
    ADD CONSTRAINT pengajuan_koreksi_guru_id_fkey FOREIGN KEY (guru_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: penilaian penilaian_dibuat_oleh_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.penilaian
    ADD CONSTRAINT penilaian_dibuat_oleh_fkey FOREIGN KEY (dibuat_oleh) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: penilaian penilaian_kelas_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.penilaian
    ADD CONSTRAINT penilaian_kelas_id_fkey FOREIGN KEY (kelas_id) REFERENCES public.kelas(id) ON DELETE CASCADE;


--
-- Name: penilaian penilaian_sesi_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.penilaian
    ADD CONSTRAINT penilaian_sesi_id_fkey FOREIGN KEY (sesi_id) REFERENCES public.sesi_pertemuan(id) ON DELETE SET NULL;


--
-- Name: presensi presensi_dicatat_oleh_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi
    ADD CONSTRAINT presensi_dicatat_oleh_fkey FOREIGN KEY (dicatat_oleh) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: presensi presensi_pendaftaran_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi
    ADD CONSTRAINT presensi_pendaftaran_id_fkey FOREIGN KEY (pendaftaran_id) REFERENCES public.pendaftaran(id) ON DELETE CASCADE;


--
-- Name: presensi presensi_sesi_pertemuan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presensi
    ADD CONSTRAINT presensi_sesi_pertemuan_id_fkey FOREIGN KEY (sesi_pertemuan_id) REFERENCES public.sesi_pertemuan(id) ON DELETE CASCADE;


--
-- Name: sesi_pertemuan sesi_pertemuan_jadwal_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesi_pertemuan
    ADD CONSTRAINT sesi_pertemuan_jadwal_item_id_fkey FOREIGN KEY (jadwal_item_id) REFERENCES public.jadwal_item(id) ON DELETE RESTRICT;


--
-- Name: status_pembelajaran status_pembelajaran_dibuat_oleh_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.status_pembelajaran
    ADD CONSTRAINT status_pembelajaran_dibuat_oleh_fkey FOREIGN KEY (dibuat_oleh) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: status_pembelajaran status_pembelajaran_kelas_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.status_pembelajaran
    ADD CONSTRAINT status_pembelajaran_kelas_id_fkey FOREIGN KEY (kelas_id) REFERENCES public.kelas(id) ON DELETE CASCADE;


--
-- Name: anak; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.anak ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_perubahan; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_perubahan ENABLE ROW LEVEL SECURITY;

--
-- Name: hasil_penilaian; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.hasil_penilaian ENABLE ROW LEVEL SECURITY;

--
-- Name: jadwal_item; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.jadwal_item ENABLE ROW LEVEL SECURITY;

--
-- Name: kelas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;

--
-- Name: pembayaran; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pembayaran ENABLE ROW LEVEL SECURITY;

--
-- Name: pendaftaran; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pendaftaran ENABLE ROW LEVEL SECURITY;

--
-- Name: pengajuan_koreksi; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pengajuan_koreksi ENABLE ROW LEVEL SECURITY;

--
-- Name: penilaian; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.penilaian ENABLE ROW LEVEL SECURITY;

--
-- Name: periode_pendaftaran; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.periode_pendaftaran ENABLE ROW LEVEL SECURITY;

--
-- Name: pesan_kontak; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pesan_kontak ENABLE ROW LEVEL SECURITY;

--
-- Name: presensi; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.presensi ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limit_hits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limit_hits ENABLE ROW LEVEL SECURITY;

--
-- Name: sesi_pertemuan; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sesi_pertemuan ENABLE ROW LEVEL SECURITY;

--
-- Name: status_pembelajaran; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.status_pembelajaran ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict feQKQnlgBOIA3z5fhYemvOBkruZ8jgfA0avYfaviiNoYtdRX1dvNALnfsIkneIK

