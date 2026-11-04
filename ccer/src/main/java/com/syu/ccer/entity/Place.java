
package com.syu.ccer.entity;

import jakarta.persistence.*;
import org.locationtech.jts.geom.Geometry;
import java.time.OffsetDateTime;

@Entity
@Table(name = "places")
public class Place {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "location")
    private Geometry location;

    @Column(name = "name")
    private String name;

    @Column(name = "category")
    private String category;

    @Column(name = "address")
    private String address;

    @Column(name = "description", columnDefinition = "text")
    private String description;

    @Column(name = "price_range")
    private String priceRange;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    protected Place() {}

    public Long getId() { return id; }
    public Geometry getLocation() { return location; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public String getAddress() { return address; }
    public String getDescription() { return description; }
    public String getPriceRange() { return priceRange; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
