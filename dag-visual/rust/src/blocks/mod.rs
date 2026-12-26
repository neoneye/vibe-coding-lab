//! All blocks. The number is the block's id in saved documents and never changes.
use crate::ctx::*;

pub mod tools;

macro_rules! blocks {
    ($($uid:literal $module:ident $label:literal;)*) => {
        $(pub mod $module;)*

        pub fn eval(uid: i32, c: &Ctx) -> Out {
            match uid {
                $($uid => $module::eval(c),)*
                _ => Err(format!("Unknown block {uid}.")),
            }
        }
        pub fn label(uid: i32) -> &'static str {
            match uid {
                $($uid => $label,)*
                _ => "Block",
            }
        }
    };
}

blocks! {
    20000 gfx_bias "Bias";
    20001 gfx_mask "Mask";
    20002 gfx_medianblur "Median Blur";
    20003 gfx_blur1 "Blur1";
    20004 gfx_blur3 "Blur3";
    20005 gfx_bump1 "Bump1";
    20006 gfx_outline "Outline";
    20007 gfx_cell1d "Cell 1D";
    20008 gfx_cell "Cell";
    20010 gfx_rgbcycle "RGB Cycle";
    20011 gfx_border "Border";
    20012 gfx_material1 "Material1";
    20013 gfx_distance "Distance";
    20014 gfx_deform1 "Deform1";
    20016 gfx_outline2 "Outline2";
    20017 gfx_shadow2 "Shadow2";
    20018 gfx_extract "Extract";
    20019 gfx_extracttexture "Extract Texture";
    20020 gfx_range "Range";
    20022 gfx_flare "Flare";
    20023 gfx_solid "Solid";
    20025 gfx_gameoflife "Game of Life";
    20026 gfx_gamma "Gamma";
    20027 gfx_rendermesh "Render Mesh";
    20028 gfx_disco1 "Disco1";
    20029 gfx_analyze "Analyze";
    20030 gfx_blur2 "Blur2";
    20031 gfx_interlace "Interlace";
    20032 gfx_invert "Invert";
    20033 gfx_join "Join";
    20034 gfx_gradient "Gradient";
    20035 gfx_lightmap "Lightmap";
    20036 gfx_photo "Photo";
    20037 gfx_makealpha "Make Alpha";
    20038 gfx_maketile "Make Tile";
    20039 gfx_rotate "Rotate";
    20045 gfx_rect1 "Rect1";
    20046 gfx_trim "Trim";
    20047 gfx_pattern "Pattern";
    20048 gfx_dot "Dot";
    20049 gfx_zoomblur "Zoom Blur";
    20050 gfx_crop "Crop";
    20051 gfx_sharp2 "Sharp2";
    20053 gfx_text "Text";
    20056 gfx_zoom "Zoom";
    20057 gfx_repeat "Repeat";
    20058 gfx_reflex "Reflex";
    20059 gfx_glowrect1 "Glow Rect1";
    20060 gfx_stripe1 "Stripe1";
    20061 gfx_slice "Slice";
    20062 gfx_perlin "Perlin";
    20063 gfx_bumpmap "BumpMap";
    20064 gfx_light1 "Light1";
    20065 gfx_fit "Fit";
    20066 gfx_hsvadjust "HSV Adjust";
    20067 gfx_mix "Mix";
    20068 gfx_offset "Offset";
    20069 gfx_blur "Blur";
    20070 gfx_renderpath2 "Render Path2";
    20071 gfx_leopard "Leopard";
    20072 gfx_colorblind "Color2";
    20073 gfx_resize "Resize";
    20075 gfx_shadow "Shadow";
    20078 gfx_rasterize "Rasterize";
    20079 gfx_light "Light";
    20080 gfx_threshold "Threshold";
    20081 gfx_hint "Hint";
    20082 gfx_heal "Heal";
    20083 gfx_fault "Fault";
    20084 gfx_arrow "Arrow";
    20085 gfx_box "Box";
    20086 gfx_deform "Deform";
    20087 gfx_worley "Worley";
    20088 gfx_material "Material";
    20089 gfx_spot "Spot";
    20090 gfx_glowrect "Glow Rect";
    20091 gfx_transform "Transform";
    20092 gfx_stripe "Stripe";
    20093 gfx_sharp "Sharp";
    20094 gfx_disco "Disco";
    20095 gfx_scope "Scope";
    20096 gfx_waveform "Waveform";
    20097 gfx_histogram "Histogram";
    20098 gfx_radial "Radial";
    20099 gfx_blendmap "Blendmap";
    20100 gfx_matrix "Matrix";
    20101 gfx_chaos "Chaos";
    20102 gfx_city "City";
    20103 gfx_distancefromcolor "Dicol";
    20104 gfx_kaleidoscope "Kaleido";
    20105 gfx_clamp "Clamp";
    20106 gfx_solarize "Solarize";
    20107 gfx_topolar "To Polar";
    20108 gfx_frompolar "From Polar";
    20109 gfx_matte "Matte";
    20110 gfx_twirl "Twirl";
    20111 gfx_lens "Lens";
    20112 gfx_rgbleak "RGB Leak";
    20113 gfx_tritone "Tritone";
    20114 gfx_match "Match";
    20115 gfx_shear "Shear";
    20116 gfx_cube "Cube";
    21000 gfx_fire "Fire";
    21001 gfx_water "Water";
    21002 gfx_voxel "Voxel Land";
    21003 gfx_quaternion "Quaternion";
    21004 gfx_rays "Light Rays";
    21005 gfx_randomcells "Random Cells";
    21006 gfx_dla "DLA";
    21007 gfx_fractal "Fractal";
    21008 gfx_wave "Waves";
    21009 gfx_randomstripe "Random Stripe";
    21010 gfx_filler "Filler";
    21011 gfx_thinning "Thinning";
    21012 gfx_synth "Synth";
    21013 gfx_daltonize "Daltonize";
    21014 gfx_canny "Canny";
    21015 gfx_levels "Levels";
    21016 gfx_ramp "Color Ramp";
    21017 gfx_tiles "Tiles";
    21018 gfx_bevel "Bevel";
    21019 gfx_motionblur "Motion Blur";
    21020 gfx_blurmap "Blur Map";
    21021 gfx_grain "Grain";
    21022 gfx_tilt "Tilt";
    21023 gfx_cells "Cells";
    21024 gfx_truchet "Truchet";
    21025 gfx_weave "Weave";
    21026 gfx_knit "Knit";
    21027 gfx_brick "Bricks";
    21028 gfx_wood "Wood";
    21029 gfx_marble "Marble";
    21030 gfx_clouds "Clouds";
    21031 gfx_stars "Stars";
    21032 gfx_reaction "Reaction";
    21033 gfx_maze "Maze";
    21034 gfx_lightning "Lightning";
    21035 gfx_cracks "Cracks";
    21036 gfx_curves "Curves";
    21037 gfx_vignette "Vignette";
    21038 gfx_bloom "Bloom";
    21039 gfx_clarity "Local Contrast";
    21040 gfx_shadowlight "Shadows Highlights";
    21041 gfx_lensblur "Lens Blur";
    21042 gfx_whitebalance "White Balance";
    21043 gfx_selective "Selective Color";
    21044 gfx_halftone "Halftone";
    21045 gfx_dither "Dither";
    21046 gfx_engrave "Engraving";
    21047 gfx_stipple "Stipple";
    21048 gfx_oil "Oil Paint";
    21049 gfx_watercolor "Watercolor";
    21050 gfx_pencil "Pencil";
    21051 gfx_glass "Textured Glass";
    21052 gfx_globe "Globe";
    21053 gfx_pagecurl "Page Curl";
    21054 gfx_droste "Droste";
    21055 gfx_flow "Flow";
    21056 gfx_crt "Tube TV";
    21057 gfx_vhs "Video Tape";
    21058 gfx_glitch "Glitch";
    21059 gfx_pixelsort "Pixel Sort";
    21060 gfx_studs "Toy Bricks";
    21061 gfx_stitch "Cross Stitch";
    21062 gfx_lowpoly "Low Poly";
    21063 gfx_crumple "Crumpled Paper";
    21064 gfx_extrude "Extrude";
    21065 gfx_neon "Neon";
    21066 gfx_ascii "Characters";
    21067 gfx_droplets "Droplets";
    30000 mesh_grid "Grid";
    30002 mesh_plane "Plane";
    30003 mesh_transform "Transform";
    30005 mesh_tunnel "Tunnel";
    30006 mesh_twirl "Twirl";
    30100 mesh_flight "Flight";
    50001 path_edit "Edit";
    50002 path_align "Align";
    50003 path_soft "Soft";
    50004 path_shape "Shape";
    50005 path_mount2 "Mount2";
    50006 path_style2 "Style2";
    50007 path_transform2 "Transform2";
    50008 path_mix "Mix";
    50009 path_gear "Gear";
    50010 path_transform "Transform";
    50011 path_style "Style";
    50012 path_mount "Mount";
    50013 path_stripe "Stripe";
    50014 path_repeat "Repeat";
    50015 path_quilt "Quilt";
    50100 path_dash "Dash";
    50101 path_spiro "Spirograph";
    50102 path_plant "Plant";
    50103 path_trace "Trace";
}
