// Browser platform adapter for doomgeneric.
//
// Doom's engine owns the game loop and framebuffer. This file translates the
// small doomgeneric platform interface into SDL2 calls that Emscripten maps to
// browser APIs.

#include "doomgeneric.h"
#include "doomkeys.h"

#include <SDL.h>
#include <ctype.h>
#include <emscripten.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#define KEYQUEUE_SIZE 16

static SDL_Window *window = NULL;
static SDL_Renderer *renderer = NULL;
static SDL_Texture *texture = NULL;

static unsigned short keyQueue[KEYQUEUE_SIZE];
static unsigned int keyQueueWriteIndex = 0;
static unsigned int keyQueueReadIndex = 0;

static void failSdl(const char *operation)
{
    fprintf(stderr, "%s failed: %s\n", operation, SDL_GetError());
    abort();
}

static unsigned char convertToDoomKey(unsigned int key)
{
    switch (key)
    {
        case SDLK_RETURN:
            return KEY_ENTER;
        case SDLK_ESCAPE:
            return KEY_ESCAPE;
        case SDLK_LEFT:
            return KEY_LEFTARROW;
        case SDLK_RIGHT:
            return KEY_RIGHTARROW;
        case SDLK_UP:
            return KEY_UPARROW;
        case SDLK_DOWN:
            return KEY_DOWNARROW;
        case SDLK_LCTRL:
        case SDLK_RCTRL:
            return KEY_FIRE;
        case SDLK_SPACE:
            return KEY_USE;
        case SDLK_LSHIFT:
        case SDLK_RSHIFT:
            return KEY_RSHIFT;
        case SDLK_LALT:
        case SDLK_RALT:
            return KEY_LALT;
        case SDLK_F2:
            return KEY_F2;
        case SDLK_F3:
            return KEY_F3;
        case SDLK_F4:
            return KEY_F4;
        case SDLK_F5:
            return KEY_F5;
        case SDLK_F6:
            return KEY_F6;
        case SDLK_F7:
            return KEY_F7;
        case SDLK_F8:
            return KEY_F8;
        case SDLK_F9:
            return KEY_F9;
        case SDLK_F10:
            return KEY_F10;
        case SDLK_F11:
            return KEY_F11;
        case SDLK_EQUALS:
        case SDLK_PLUS:
            return KEY_EQUALS;
        case SDLK_MINUS:
            return KEY_MINUS;
        default:
            return (unsigned char)tolower((int)key);
    }
}

static void addKeyToQueue(int pressed, unsigned int keyCode)
{
    unsigned char key = convertToDoomKey(keyCode);
    unsigned short keyData = (unsigned short)((pressed << 8) | key);

    keyQueue[keyQueueWriteIndex] = keyData;
    keyQueueWriteIndex = (keyQueueWriteIndex + 1) % KEYQUEUE_SIZE;
}

static void handleKeyInput(void)
{
    SDL_Event event;

    while (SDL_PollEvent(&event))
    {
        if (event.type == SDL_QUIT)
        {
            puts("Quit requested");
            return;
        }

        if (event.type == SDL_KEYDOWN)
        {
            addKeyToQueue(1, (unsigned int)event.key.keysym.sym);
        }
        else if (event.type == SDL_KEYUP)
        {
            addKeyToQueue(0, (unsigned int)event.key.keysym.sym);
        }
    }
}

void DG_Init(void)
{
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS) != 0)
    {
        failSdl("SDL_Init");
    }

    // Doom has already rendered the frame in C. Nearest-neighbor scaling keeps
    // those pixels crisp when CSS enlarges the canvas.
    SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "0");

    window = SDL_CreateWindow(
        "DOOM",
        SDL_WINDOWPOS_UNDEFINED,
        SDL_WINDOWPOS_UNDEFINED,
        DOOMGENERIC_RESX,
        DOOMGENERIC_RESY,
        SDL_WINDOW_SHOWN);

    if (window == NULL)
    {
        failSdl("SDL_CreateWindow");
    }

    // A software renderer is enough here: Doom produces the final pixels, and
    // SDL only needs to copy them into the browser canvas.
    renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    if (renderer == NULL)
    {
        failSdl("SDL_CreateRenderer");
    }

    texture = SDL_CreateTexture(
        renderer,
        SDL_PIXELFORMAT_ARGB8888,
        SDL_TEXTUREACCESS_STREAMING,
        DOOMGENERIC_RESX,
        DOOMGENERIC_RESY);

    if (texture == NULL)
    {
        failSdl("SDL_CreateTexture");
    }

    SDL_RendererInfo rendererInfo;
    if (SDL_GetRendererInfo(renderer, &rendererInfo) == 0)
    {
        printf("Browser renderer: %s, texture %dx%d\n",
               rendererInfo.name,
               DOOMGENERIC_RESX,
               DOOMGENERIC_RESY);
    }
}

void DG_DrawFrame(void)
{
    if (SDL_UpdateTexture(
            texture,
            NULL,
            DG_ScreenBuffer,
            DOOMGENERIC_RESX * (int)sizeof(uint32_t)) != 0)
    {
        failSdl("SDL_UpdateTexture");
    }

    if (SDL_RenderClear(renderer) != 0)
    {
        failSdl("SDL_RenderClear");
    }

    if (SDL_RenderCopy(renderer, texture, NULL, NULL) != 0)
    {
        failSdl("SDL_RenderCopy");
    }

    SDL_RenderPresent(renderer);
    handleKeyInput();
}

void DG_SleepMs(uint32_t milliseconds)
{
    SDL_Delay(milliseconds);
}

uint32_t DG_GetTicksMs(void)
{
    return SDL_GetTicks();
}

int DG_GetKey(int *pressed, unsigned char *doomKey)
{
    if (keyQueueReadIndex == keyQueueWriteIndex)
    {
        return 0;
    }

    unsigned short keyData = keyQueue[keyQueueReadIndex];
    keyQueueReadIndex = (keyQueueReadIndex + 1) % KEYQUEUE_SIZE;

    *pressed = keyData >> 8;
    *doomKey = keyData & 0xff;

    return 1;
}

void DG_SetWindowTitle(const char *title)
{
    if (window != NULL)
    {
        SDL_SetWindowTitle(window, title);
    }
}

int main(int argc, char **argv)
{
    doomgeneric_Create(argc, argv);

    // Browsers own their event loop. Emscripten asks the browser to call one
    // Doom tick for each animation frame instead of blocking in a while loop.
    emscripten_set_main_loop(doomgeneric_Tick, 0, 1);

    return 0;
}
