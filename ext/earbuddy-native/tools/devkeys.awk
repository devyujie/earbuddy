# Writes the Rust table of the device property keys Windows documents, from
# the Windows SDK's `shared/devpkey.h`: one `DEFINE_DEVPROPKEY` a line.
#
#   awk -f tools/devkeys.awk "<sdk>/Include/<version>/shared/devpkey.h" > src/devkeys.rs
#
# The table is read when the app is built, and asked of each device node when
# a report is made: see the head of the file this writes.

/^DEFINE_DEVPROPKEY\(/ {
    line = $0
    sub(/^[ \t]*DEFINE_DEVPROPKEY\(/, "", line)
    sub(/\)[ \t]*;.*$/, "", line)
    # The name, three numbers, the eight bytes of the last number, the id.
    count = split(line, part, ",")
    if (count != 13) {
        print "devkeys.awk: a key does not have 13 arguments: " $0 > "/dev/stderr"
        bad = 1
        exit 1
    }
    for (i = 1; i <= count; i++) gsub(/[ \t]/, "", part[i])
    item[++keys] = sprintf("    (\"%s\", key(guid(%s, %s, %s, [%s, %s, %s, %s, %s, %s, %s, %s]), %s)),", \
        part[1], part[2], part[3], part[4], part[5], part[6], part[7], part[8], part[9], part[10], part[11], part[12], part[13])
}

END {
    if (bad) exit 1
    print "//! The device property keys Windows documents: every `DEFINE_DEVPROPKEY` of"
    print "//! the Windows SDK's `shared/devpkey.h` (10.0.26100.0), generated from it."
    print "//!"
    print "//! Windows lists a device's properties to nobody: asked for a key of all"
    print "//! zeros, the store says there is no such value, and the registry key that"
    print "//! keeps them cannot be read by an app that is not run as an administrator."
    print "//! So a report asks each node for each key here, and for the ones a charge"
    print "//! is kept under (`pnp::CHARGE_KEYS`)."
    print "//!"
    print "//! Written by `tools/devkeys.awk`; do not edit."
    print ""
    print "use crate::win32::{guid, key, DEVPROPKEY};"
    print ""
    print "/// A documented property's key, and the name the SDK gives it."
    printf "pub const DOCUMENTED: [(&str, DEVPROPKEY); %d] = [\n", keys
    for (i = 1; i <= keys; i++) print item[i]
    print "];"
}
