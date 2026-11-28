package com.duetrack.auth.infrastructure;

/** Minimal workspace projection needed by the session snapshot. */
public class WorkspaceInfo {

    private Long id;
    private String name;
    private String timezone;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }
}
