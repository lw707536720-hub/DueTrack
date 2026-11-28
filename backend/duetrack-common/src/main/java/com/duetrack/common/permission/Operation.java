package com.duetrack.common.permission;

/** Operation dimension of the FSD functional x operation permission matrix. */
public enum Operation {
    CREATE("C"),
    READ("R"),
    UPDATE("U"),
    DELETE("D"),
    APPROVE("A"),
    EXPORT("X");

    private final String shorthand;

    Operation(String shorthand) {
        this.shorthand = shorthand;
    }

    public String shorthand() {
        return shorthand;
    }
}
