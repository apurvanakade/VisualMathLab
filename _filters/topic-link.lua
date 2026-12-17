-- Copyright (c) 2026 Apurva Nakade. All rights reserved.
-- Released under Apache 2.0 license as described in the file LICENSE.
-- Authors: Apurva Nakade

-- Gives an app page the address of its topic page, as `topic-href`, for
-- the link under its title (_partials/title-block.html).
--
-- A page names its topic by the topic page's title (`topic:`), and a
-- Pandoc template can't look that up, so this filter does: `topic-pages`
-- is the list of {title, href} that scripts/build-sidebar.mjs writes into
-- _sidebar.yml. Both titles are compared as Pandoc parsed them (it curls
-- the apostrophe in "Sperner's Lemma" in each).

function Meta (meta)
  if meta.topic == nil or meta["topic-pages"] == nil then
    return nil
  end
  local topic = pandoc.utils.stringify(meta.topic)
  for _, page in ipairs(meta["topic-pages"]) do
    if pandoc.utils.stringify(page.title) == topic then
      meta["topic-href"] = pandoc.utils.stringify(page.href)
      return meta
    end
  end
  return nil
end
