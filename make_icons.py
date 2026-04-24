"""
Generate icon16.png, icon48.png, icon128.png for the TA Backlog Reminder extension.

Design: a stylized gamepad silhouette in amber on a dark rounded-square badge.
Generic enough that PC / PlayStation / Nintendo users don't feel it's Xbox-specific.
"""

from PIL import Image, ImageDraw

BG = (26, 26, 30, 255)        # #1a1a1e — matches panel background
ACCENT = (245, 158, 11, 255)  # #f59e0b — matches panel accent


def draw_icon(size: int) -> Image.Image:
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # --- Dark rounded-square badge background ---
    badge_radius = max(2, int(size * 0.22))
    draw.rounded_rectangle(
        [(0, 0), (size - 1, size - 1)],
        radius=badge_radius,
        fill=BG,
    )

    # --- Gamepad body (amber rounded rectangle with two grip bumps) ---
    pad_w = int(size * 0.76)
    pad_h = int(size * 0.46)
    pad_x = (size - pad_w) // 2
    pad_y = (size - pad_h) // 2
    pad_radius = max(2, pad_h // 2)

    draw.rounded_rectangle(
        [(pad_x, pad_y), (pad_x + pad_w, pad_y + pad_h)],
        radius=pad_radius,
        fill=ACCENT,
    )

    # Add slight grip bumps on bottom corners (read as controller handles)
    grip_r = int(pad_h * 0.32)
    # Left grip
    draw.ellipse(
        [(pad_x - grip_r // 2, pad_y + pad_h - grip_r),
         (pad_x - grip_r // 2 + grip_r * 2, pad_y + pad_h + grip_r)],
        fill=ACCENT,
    )
    # Right grip
    draw.ellipse(
        [(pad_x + pad_w - grip_r * 2 + grip_r // 2, pad_y + pad_h - grip_r),
         (pad_x + pad_w + grip_r // 2, pad_y + pad_h + grip_r)],
        fill=ACCENT,
    )

    # --- Interior cutouts (drawn in BG color, "punched out" of the amber) ---
    # Skip interior detail at 16px — it just becomes mud.
    if size >= 32:
        # D-pad: plus/cross on left side
        dpad_cx = pad_x + pad_w // 4
        dpad_cy = pad_y + pad_h // 2
        dpad_arm = max(2, int(pad_h * 0.30))
        dpad_thick = max(2, int(dpad_arm * 0.55))

        draw.rectangle(
            [(dpad_cx - dpad_arm, dpad_cy - dpad_thick // 2),
             (dpad_cx + dpad_arm, dpad_cy + dpad_thick // 2)],
            fill=BG,
        )
        draw.rectangle(
            [(dpad_cx - dpad_thick // 2, dpad_cy - dpad_arm),
             (dpad_cx + dpad_thick // 2, dpad_cy + dpad_arm)],
            fill=BG,
        )

        # Buttons: two circles on right side, offset diagonally (suggests the
        # universal diamond layout without committing to a specific platform).
        btn_zone_cx = pad_x + (pad_w * 3) // 4
        btn_zone_cy = pad_y + pad_h // 2
        btn_r = max(2, int(pad_h * 0.16))
        btn_spacing = max(2, int(pad_h * 0.24))

        # Upper-right button
        draw.ellipse(
            [(btn_zone_cx + btn_spacing - btn_r, btn_zone_cy - btn_spacing - btn_r),
             (btn_zone_cx + btn_spacing + btn_r, btn_zone_cy - btn_spacing + btn_r)],
            fill=BG,
        )
        # Lower-left button
        draw.ellipse(
            [(btn_zone_cx - btn_spacing - btn_r, btn_zone_cy + btn_spacing - btn_r),
             (btn_zone_cx - btn_spacing + btn_r, btn_zone_cy + btn_spacing + btn_r)],
            fill=BG,
        )

    return img


def main() -> None:
    for size in (16, 48, 128):
        icon = draw_icon(size)
        out = f'/home/claude/ta-backlog-reminder/icons/icon{size}.png'
        icon.save(out, 'PNG')
        print(f'wrote {out}')


if __name__ == '__main__':
    main()
