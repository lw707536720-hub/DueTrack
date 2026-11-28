package com.duetrack.auth.infrastructure;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/** Workspace projection lookup used when building the session snapshot. */
@Mapper
public interface WorkspaceMapper {

    @Select("SELECT id, name, timezone FROM workspace WHERE id = #{id}")
    WorkspaceInfo findById(@Param("id") Long id);
}
