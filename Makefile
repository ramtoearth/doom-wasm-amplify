# Compile doomgeneric's C source into a browser-loadable WebAssembly module.
#
# Emscripten uses two familiar compiler phases:
#   1. Compile each .c file into an object file (.o).
#   2. Link all object files into doom.js + doom.wasm.

EMCC ?= emcc
BUILD ?= debug

ENGINE_DIR := vendor/doomgeneric/doomgeneric
BUILD_DIR = build/$(BUILD)
DIST_DIR := dist
PREBUILT_DIR := prebuilt

ENGINE_SOURCE_NAMES := \
	dummy.c am_map.c doomdef.c doomstat.c dstrings.c d_event.c d_items.c \
	d_iwad.c d_loop.c d_main.c d_mode.c d_net.c f_finale.c f_wipe.c \
	g_game.c hu_lib.c hu_stuff.c info.c i_cdmus.c i_endoom.c i_joystick.c \
	i_scale.c i_sound.c i_system.c i_timer.c memio.c m_argv.c m_bbox.c \
	m_cheat.c m_config.c m_controls.c m_fixed.c m_menu.c m_misc.c m_random.c \
	p_ceilng.c p_doors.c p_enemy.c p_floor.c p_inter.c p_lights.c p_map.c \
	p_maputl.c p_mobj.c p_plats.c p_pspr.c p_saveg.c p_setup.c p_sight.c \
	p_spec.c p_switch.c p_telept.c p_tick.c p_user.c r_bsp.c r_data.c \
	r_draw.c r_main.c r_plane.c r_segs.c r_sky.c r_things.c sha1.c sounds.c \
	statdump.c st_lib.c st_stuff.c s_sound.c tables.c v_video.c wi_stuff.c \
	w_checksum.c w_file.c w_main.c w_wad.c z_zone.c w_file_stdc.c i_input.c \
	i_video.c doomgeneric.c mus2mid.c i_sdlmusic.c i_sdlsound.c

PLATFORM_SOURCE := src/platform/doomgeneric_web.c
PLATFORM_OBJECT = $(BUILD_DIR)/doomgeneric_web.o

ENGINE_SOURCES := $(addprefix $(ENGINE_DIR)/,$(ENGINE_SOURCE_NAMES))
ENGINE_OBJECTS = $(patsubst $(ENGINE_DIR)/%.c,$(BUILD_DIR)/%.o,$(ENGINE_SOURCES))
OBJECTS = $(ENGINE_OBJECTS) $(PLATFORM_OBJECT)

COMMON_FLAGS := \
	-std=gnu11 \
	-DFEATURE_SOUND \
	-I$(ENGINE_DIR) \
	-sUSE_SDL=2 \
	-sUSE_SDL_MIXER=2 \
	-sSDL2_MIXER_FORMATS='["mid"]'

ifeq ($(BUILD),release)
	COMPILE_OPT_FLAGS := -O3 -DNDEBUG
	LINK_OPT_FLAGS := -O3
else
	COMPILE_OPT_FLAGS := -O0 -gsource-map
	LINK_OPT_FLAGS := -O0 -gsource-map -sASSERTIONS=2
endif

LINK_FLAGS := \
	-sMODULARIZE=1 \
	-sEXPORT_ES6=1 \
	-sEXPORT_NAME=createDoomModule \
	-sENVIRONMENT=web \
	-sALLOW_MEMORY_GROWTH=1 \
	-sFORCE_FILESYSTEM=1 \
	-sEXPORTED_RUNTIME_METHODS='["FS"]' \
	-sNO_EXIT_RUNTIME=1

WEB_FILES := \
	web/index.html \
	web/styles.css \
	web/app.js \
	web/assets/freedoom1.wad \
	web/licenses/freedoom.txt \
	web/licenses/freedoom-credits.txt
DIST_WEB_FILES := $(patsubst web/%,$(DIST_DIR)/%,$(WEB_FILES))

.PHONY: all debug release compile clean serve

all: debug

debug:
	rm -f $(DIST_DIR)/doom.js $(DIST_DIR)/doom.wasm $(DIST_DIR)/doom.wasm.map
	$(MAKE) BUILD=debug compile

release:
	rm -f $(DIST_DIR)/doom.js $(DIST_DIR)/doom.wasm $(DIST_DIR)/doom.wasm.map
	$(MAKE) BUILD=release compile
	mkdir -p $(PREBUILT_DIR)
	cp $(DIST_DIR)/doom.js $(DIST_DIR)/doom.wasm $(PREBUILT_DIR)/
	node ./scripts/build-static-site.mjs

compile: $(DIST_DIR)/doom.js $(DIST_WEB_FILES)
	@printf '\nBuilt %s mode in %s/\n' "$(BUILD)" "$(DIST_DIR)"

$(DIST_DIR)/doom.js: $(OBJECTS) | $(DIST_DIR)
	@echo "[link] $@"
	$(EMCC) $(COMPILE_OPT_FLAGS) $(LINK_OPT_FLAGS) $(COMMON_FLAGS) $(OBJECTS) \
		$(LINK_FLAGS) -lm -o $@

$(BUILD_DIR)/%.o: $(ENGINE_DIR)/%.c | $(BUILD_DIR)
	@echo "[cc] $<"
	$(EMCC) $(COMPILE_OPT_FLAGS) $(COMMON_FLAGS) -c $< -o $@

$(PLATFORM_OBJECT): $(PLATFORM_SOURCE) | $(BUILD_DIR)
	@echo "[cc] $<"
	$(EMCC) $(COMPILE_OPT_FLAGS) $(COMMON_FLAGS) -c $< -o $@

$(DIST_DIR)/%: web/% | $(DIST_DIR)
	@echo "[copy] $<"
	mkdir -p $(dir $@)
	cp $< $@

$(BUILD_DIR):
	mkdir -p $@

$(DIST_DIR):
	mkdir -p $@

serve: debug
	./scripts/serve.sh

clean:
	rm -rf build dist
